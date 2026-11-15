const mongoose = require('mongoose');
const { verifyToken } = require('../utils/jwt');
const User = require('../models/User');

/**
 * verifyToken middleware
 * Extracts "Bearer <token>" from the Authorization header,
 * verifies it, confirms the user exists and isActive in MongoDB,
 * and attaches req.user = { id, role, name, email }.
 * Returns 401 if the token is missing, invalid, or the account is deactivated.
 */
const verifyTokenMiddleware = async (req, res, next) => {
  const authHeader = req.headers['authorization'];

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ success: false, message: 'No token provided' });
  }

  const token = authHeader.split(' ')[1];
  const decoded = verifyToken(token);

  if (!decoded || !decoded.id || !mongoose.Types.ObjectId.isValid(decoded.id)) {
    return res.status(401).json({ success: false, message: 'Invalid or expired token' });
  }

  try {
    const user = await User.findById(decoded.id)
      .select('isActive role name email')
      .lean();

    if (!user || !user.isActive) {
      return res.status(401).json({
        success: false,
        message: 'Account is inactive or no longer exists',
      });
    }

    req.user = {
      id: user._id.toString(),
      role: user.role,
      name: user.name,
      email: user.email,
    };

    next();
  } catch (err) {
    console.error('Auth middleware error:', err);
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
};

/**
 * requireRole middleware factory
 * Checks that req.user.role is one of the allowed roles.
 * Returns 403 Forbidden if the role does not match.
 *
 * Usage: requireRole('admin') or requireRole('admin', 'driver')
 */
const requireRole = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Not authenticated' });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Access denied. Required role(s): ${roles.join(', ')}`,
      });
    }

    next();
  };
};

module.exports = { verifyToken: verifyTokenMiddleware, requireRole };

