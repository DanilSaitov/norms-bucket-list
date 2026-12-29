// Authentication Middleware
// Checks if user is logged in by verifying JWT token

const jwt = require('jsonwebtoken');
const prisma = require('../config/database');

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET || JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET must be set to at least 32 characters. Add it to .env (see .env.example).');
}

const INVALID_TOKEN = 'Invalid or expired token. Please login again.';

// ver is the account's session_version at sign-in; a password change or a logout bumps it and ends every older token.
function signToken(userId, sessionVersion) {
  return jwt.sign({ userId, ver: sessionVersion }, JWT_SECRET, { expiresIn: '7d' });
}

// { userId, ver } from a token this app signed that has not expired, otherwise null. Whether the
// session is still current is for the caller to check against the account.
function readToken(token) {
  let payload;
  try {
    payload = jwt.verify(token, JWT_SECRET);
  } catch {
    return null;
  }
  const { userId, ver } = payload;
  return Number.isInteger(userId) && Number.isInteger(ver) ? { userId, ver } : null;
}

/**
 * AUTHENTICATE - Verify the JWT cookie and load the user it belongs to
 *
 * Sets req.userId and req.role from the database, so a deleted or
 * demoted account loses access on its next request.
 *
 * Usage in routes:
 *   router.get('/protected', authenticate, controller.function)
 */
async function authenticate(req, res, next) {
  const token = req.cookies.auth_token;

  if (!token) {
    return res.status(401).json({ error: 'Not authenticated. Please login.' });
  }

  const session = readToken(token);
  if (!session) {
    return res.status(401).json({ error: INVALID_TOKEN });
  }

  const { userId, ver } = session;
  const user = await prisma.user.findUnique({
    where: { user_id: userId },
    select: { role: true, session_version: true },
  });
  if (!user || ver !== user.session_version) {
    return res.status(401).json({ error: INVALID_TOKEN });
  }

  req.userId = userId;
  req.role = user.role;
  next();
}

/**
 * REQUIRE_ROLE - Check if user has a specific role
 *
 * This middleware runs AFTER authenticate
 *
 * Usage:
 *   router.get('/admin-only', authenticate, requireRole('admin'), controller.function)
 */
function requireRole(role) {
  return (req, res, next) => {
    if (req.role !== role) {
      return res.status(403).json({
        error: 'Forbidden. You do not have permission to access this resource.'
      });
    }
    next();
  };
}

module.exports = {
  authenticate,
  requireRole,
  signToken,
  readToken,
};
