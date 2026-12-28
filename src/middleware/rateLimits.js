const { rateLimit, ipKeyGenerator } = require('express-rate-limit');

// Per-IP limits are loose on purpose: most students share the campus network's address.
const FAILED_LOGINS_PER_15_MIN = 10;
const SIGNUPS_PER_HOUR_PER_IP = 100;
const UPLOADS_PER_HOUR_PER_USER = 30;

const message = { error: 'Too many attempts. Try again later.' };

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: FAILED_LOGINS_PER_15_MIN,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => `${ipKeyGenerator(req.ip)}:${req.body.email}`,
  message,
});

const signupLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: SIGNUPS_PER_HOUR_PER_IP,
  skipFailedRequests: true,
  message,
});

// Limits guessing the current password from a live session: only a wrong one counts. Per IP + user,
// like login, so one person can only use up the attempts from their own address.
const passwordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: FAILED_LOGINS_PER_15_MIN,
  skipSuccessfulRequests: true,
  requestWasSuccessful: (req, res) => res.statusCode !== 401,
  keyGenerator: (req) => `${ipKeyGenerator(req.ip)}:${req.userId}`,
  message,
});

const uploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: UPLOADS_PER_HOUR_PER_USER,
  keyGenerator: (req) => String(req.userId),
  message,
});

module.exports = { loginLimiter, signupLimiter, passwordLimiter, uploadLimiter };
