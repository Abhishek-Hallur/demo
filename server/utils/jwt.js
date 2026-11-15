const jwt = require('jsonwebtoken');

/**
 * Sign a JWT token with the given payload.
 * Uses JWT_SECRET and JWT_EXPIRES_IN from environment variables.
 *
 * @param {Object} payload - Data to encode in the token (e.g. { id, role, name, email })
 * @returns {string} Signed JWT token string
 */
const signToken = (payload) => {
  return jwt.sign(payload, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
};

/**
 * Verify a JWT token and return the decoded payload.
 * Returns null if the token is invalid or expired.
 *
 * @param {string} token - JWT token string to verify
 * @returns {Object|null} Decoded payload or null
 */
const verifyToken = (token) => {
  try {
    return jwt.verify(token, process.env.JWT_SECRET);
  } catch (err) {
    return null;
  }
};

module.exports = { signToken, verifyToken };

