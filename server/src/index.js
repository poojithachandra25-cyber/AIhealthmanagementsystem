const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { PORT, DB, JWT_SECRET } = require('./config');

// Anyone who knows the JWT secret can mint tokens, so the built-in development value
// must never reach production.
if (JWT_SECRET === 'medpoint-dev-secret-change-me') {
  if (process.env.NODE_ENV === 'production') {
    console.error('JWT_SECRET is not set. Refusing to start in production with the development secret.');
    process.exit(1);
  }
  console.warn('Using the development JWT secret. Set JWT_SECRET (a long random string) before deploying.');
}
const { initDatabase } = require('./db');

const app = express();
// Behind Nginx in production: trust one proxy hop so req.ip (used by the rate limiters)
// is the visitor's address, not 127.0.0.1. Set TRUST_PROXY=1 in server/.env on the server.
if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY) || 1);
// The built Angular site, when present (production): served by this same app.
const { loadSite, siteRouter, cspDirectives } = require('./utils/static-site');
const site = loadSite();
// Standard security headers (also removes X-Powered-By). Doctor photos may be shown by a
// frontend on another origin, hence the cross-origin resource policy.
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    contentSecurityPolicy: { directives: cspDirectives(site?.scriptHashes) },
  }),
);
// Extra allowed origins, comma-separated (CORS_ORIGINS). In production Nginx serves the site
// and the API from the same domain, so no cross-origin calls are needed.
const corsOrigins = ['http://localhost:4200', ...(process.env.CORS_ORIGINS || '').split(',')]
  .map((o) => o.trim())
  .filter(Boolean);
app.use(cors({ origin: corsOrigins }));
// Lab report uploads carry a base64 file (≤ 5 MB → ~6.7 MB of JSON); every other route keeps the small default.
app.use('/api/records/uploads', express.json({ limit: '8mb' }));
app.use(/^\/api\/doctor\/appointments\/\d+\/reports$/, express.json({ limit: '8mb' }));
// Admin doctor saves may carry an uploaded photo (≤ 2 MB → ~2.7 MB of JSON).
app.use(/^\/api\/admin\/doctors(\/\d+)?$/, express.json({ limit: '3mb' }));
app.use(express.json());

app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
app.use('/api/auth', require('./routes/auth'));
app.use('/api/contact', require('./routes/contact'));
app.use('/api/stats', require('./routes/stats'));
app.use('/api/departments', require('./routes/departments'));
app.use('/api/doctors', require('./routes/doctors'));
app.use('/api/appointments', require('./routes/appointments'));
app.use('/api/records', require('./routes/records'));
app.use('/api/doctor', require('./routes/doctor-portal'));
app.use('/api/doctor', require('./routes/doctor-cases'));
app.use('/api/bills', require('./routes/bills'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api/chat', require('./routes/chat'));
app.use('/api/profile', require('./routes/profile'));

if (site) {
  app.use(siteRouter(site));
  console.log(`Serving the website from ${site.dir}`);
}

app.use((_req, res) => res.status(404).json({ message: 'Not found.' }));
app.use((err, _req, res, _next) => {
  // Client mistakes caught by the JSON body parser are not server errors.
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'The request body is not valid JSON.' });
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ message: 'The request is too large.' });
  }
  console.error(err);
  res.status(500).json({ message: 'Something went wrong on our side.' });
});

initDatabase()
  .then(() => {
    console.log(`Connected to MySQL database "${DB.database}" on ${DB.host}:${DB.port}`);
    app.listen(PORT, () => console.log(`MedPoint API listening on http://localhost:${PORT}`));
  })
  .catch((err) => {
    console.error(`Could not initialise MySQL (${DB.host}:${DB.port}/${DB.database}):`, err.message);
    process.exit(1);
  });
