// Serves the built Angular site from the same Express app as the API (one Node.js app on
// managed hosting such as Hostinger Cloud). Locally the Angular dev server is used instead,
// so this does nothing until `npm run build` has produced the files.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const express = require('express');

const DEFAULT_DIR = path.join(__dirname, '../../../dist/hospital-management-system/browser');

/** sha256 sources for the inline <script>s in index.html, so the CSP can allow exactly those. */
function inlineScriptHashes(html) {
  return [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(([, body]) => {
    // Browsers hash the script after turning CRLF/CR into LF (a Windows checkout has CRLF).
    const text = body.replace(/\r\n?/g, '\n');
    return `'sha256-${crypto.createHash('sha256').update(text).digest('base64')}'`;
  });
}

/** Content-Security-Policy directives for the site (helmet format). */
function cspDirectives(scriptHashes = []) {
  return {
    defaultSrc: ["'self'"],
    scriptSrc: ["'self'", ...scriptHashes],
    styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
    fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
    // Doctor photos may be any https URL the admin enters; PDFs and previews use blob: URLs.
    imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
    connectSrc: ["'self'", 'https://api.emailjs.com'],
    frameSrc: ["'self'", 'blob:'],
    objectSrc: ["'none'"],
    baseUri: ["'self'"],
    formAction: ["'self'"],
    frameAncestors: ["'self'"],
  };
}

/** Reads the built site, if there is one. Returns null when it has not been built. */
function loadSite(dir = process.env.STATIC_DIR || DEFAULT_DIR) {
  const indexFile = path.join(dir, 'index.html');
  if (!fs.existsSync(indexFile)) return null;
  return { dir, indexFile, scriptHashes: inlineScriptHashes(fs.readFileSync(indexFile, 'utf8')) };
}

/** Static files plus the single-page-app fallback: any non-API GET gets index.html. */
function siteRouter(site) {
  const router = express.Router();
  router.use(
    express.static(site.dir, {
      index: false,
      setHeaders(res, file) {
        // Hashed bundle names (main-J4N4HNPA.js) never change; index.html always must be fresh.
        res.setHeader(
          'Cache-Control',
          /-[A-Z0-9]{8}\.(js|css)$/.test(file) ? 'public, max-age=31536000, immutable' : 'no-cache',
        );
      },
    }),
  );
  router.get(/^\/(?!api(\/|$)).*/, (_req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(site.indexFile);
  });
  return router;
}

module.exports = { loadSite, siteRouter, cspDirectives, inlineScriptHashes };
