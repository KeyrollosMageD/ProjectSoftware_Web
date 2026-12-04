/**
 * src/middleware/auth.js
 * ----------------------
 * Signs JWT tokens upon login/registration and protects API endpoints
 * by verifying the "Authorization: Bearer <token>" request header.
 */

import jwt from 'jsonwebtoken';
import { User } from '../domain/User.js';

function getJwtSecret() {
  return process.env.JWT_SECRET || 'reqstudio_cf313_jwt_secret_key_2026';
}

/**
 * Generates a 7-day signed JWT containing the user's ID and email.
 */
export function signToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      name: user.name,
    },
    getJwtSecret(),
    { expiresIn: '7d' }
  );
}

/**
 * Express middleware that authenticates the caller and attaches `req.user`.
 */
export function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please log in.' });
    return;
  }

  const token = header.slice('Bearer '.length).trim();
  try {
    const payload = jwt.verify(token, getJwtSecret());
    const user = User.findById(payload.sub);
    if (!user) {
      res.status(401).json({ error: 'User account not found. Please log in again.' });
      return;
    }
    req.user = user;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired session token. Please log in again.' });
  }
}
