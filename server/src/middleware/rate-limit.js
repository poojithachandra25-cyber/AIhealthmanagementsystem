// Brute-force protection for the sign-in, password-reset and sign-up endpoints.
// Counters live in memory, so they reset when the server restarts. Behind a reverse proxy,
// set Express's `trust proxy` so req.ip is the visitor's address, not the proxy's.
const { rateLimit, ipKeyGenerator } = require('express-rate-limit');

const MINUTE = 60 * 1000;
const envNumber = (name, fallback) => {
  const n = Number(process.env[name]);
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

/** Same JSON shape as every other API error, plus a machine-readable code. */
const tooMany = (message) => (_req, res, _next, options) =>
  res.status(options.statusCode).json({ code: 'RATE_LIMITED', message });

const email = (req) =>
  String(req.body?.email ?? '')
    .trim()
    .toLowerCase();

/**
 * Login: wrong passwords per IP + email. Successful sign-ins don't count, so a person who
 * mistypes once is never locked out by their own later successes.
 */
const loginLimiter = rateLimit({
  windowMs: 15 * MINUTE,
  limit: envNumber('LOGIN_MAX_FAILS', 5),
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  keyGenerator: (req) => `${ipKeyGenerator(req.ip)}|${email(req)}`,
  handler: tooMany('Too many failed sign-in attempts. Please wait 15 minutes and try again.'),
});

/** Forgot password: resets per IP, successful or not. */
const resetLimiter = rateLimit({
  windowMs: 15 * MINUTE,
  limit: envNumber('RESET_MAX', 5),
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: tooMany('Too many password reset attempts. Please wait 15 minutes and try again.'),
});

/** Sign-up: new accounts per IP. */
const registerLimiter = rateLimit({
  windowMs: 60 * MINUTE,
  limit: envNumber('REGISTER_MAX', 30),
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: tooMany('Too many sign-ups from this network. Please try again in an hour.'),
});

module.exports = { loginLimiter, resetLimiter, registerLimiter };
