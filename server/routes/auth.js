const express = require('express');
const { body, validationResult } = require('express-validator');
const User = require('../models/User');
const { verifyToken } = require('../middleware/auth');

const router = express.Router();

// ─── Validation rules ───────────────────────────────────────────────────────

const loginValidation = [
  body('email').isEmail().withMessage('Valid email is required').normalizeEmail(),
  body('password').notEmpty().withMessage('Password is required'),
];

const registerValidation = [
  body('name').trim().notEmpty().withMessage('Name is required').isLength({ max: 100 }),
  body('email').isEmail().withMessage('Valid email is required').normalizeEmail(),
  body('password')
    .isLength({ min: 6, max: 128 })
    .withMessage('Password must be at least 6 characters'),
  body('phone')
    .optional({ values: 'falsy' })
    .trim()
    .isLength({ max: 30 })
    .withMessage('Phone number is too long'),
];

// ─── POST /api/auth/login ────────────────────────────────────────────────────

/**
 * Login with email and password.
 * Returns a JWT token and user info (password excluded).
 */
router.post('/login', loginValidation, async (req, res) => {
  // Check for validation errors
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: errors.array()[0].msg,
      errors: errors.array(),
    });
  }

  try {
    const { email, password } = req.body;
    let queryEmail = email ? String(email).toLowerCase().trim() : '';
    // Backward compatibility for legacy demo accounts
    if (queryEmail === 'driver1@saferide.com') queryEmail = 'driver@saferide.com';
    if (queryEmail === 'parent1@saferide.com') queryEmail = 'parent@saferide.com';

    // Find user and explicitly select the password field (it's excluded by default)
    let user = await User.findOne({ email: queryEmail }).select('+password');
    if (!user && (queryEmail === 'driver@saferide.com' || queryEmail === 'parent@saferide.com')) {
      // Fallback check if seeded with legacy '1' suffix
      const altEmail = queryEmail === 'driver@saferide.com' ? 'driver1@saferide.com' : 'parent1@saferide.com';
      user = await User.findOne({ email: altEmail }).select('+password');
    }
    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    // Check account status
    if (!user.isActive) {
      return res.status(403).json({ success: false, message: 'Account is deactivated' });
    }

    // Compare provided password with stored hash
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    // Generate JWT
    const token = user.generateToken();

    res.json({
      success: true,
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        phone: user.phone,
        isActive: user.isActive,
      },
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
});

// ─── POST /api/auth/register ─────────────────────────────────────────────────

/**
 * Register a new parent account.
 * Only available when OPEN_REGISTRATION=true in environment.
 * Public registration is strictly locked to role='parent'.
 */
router.post('/register', registerValidation, async (req, res) => {
  // Guard: open registration must be enabled
  if (process.env.OPEN_REGISTRATION !== 'true') {
    return res.status(403).json({
      success: false,
      message: 'Registration is closed. Contact an administrator.',
    });
  }

  // Check for validation errors
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: errors.array()[0].msg,
      errors: errors.array(),
    });
  }

  try {
    const { name, email, password, phone } = req.body;

    // Check if email already exists
    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(409).json({ success: false, message: 'Email already registered' });
    }

    // Create parent user — public registration never allows admin/driver self-assignment
    const user = await User.create({
      name,
      email,
      password,
      role: 'parent',
      phone: phone || null,
    });

    const token = user.generateToken();

    res.status(201).json({
      success: true,
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        phone: user.phone,
        isActive: user.isActive,
      },
    });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
});

// ─── GET /api/auth/me ────────────────────────────────────────────────────────

/**
 * Return the currently authenticated user's profile.
 * Requires a valid Bearer token.
 */
router.get('/me', verifyToken, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    res.json({
      success: true,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        phone: user.phone,
        isActive: user.isActive,
        createdAt: user.createdAt,
      },
    });
  } catch (err) {
    console.error('Get me error:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
});

// ─── PUT /api/auth/profile ───────────────────────────────────────────────────

/**
 * Update the authenticated user's profile (name, phone, optional password change).
 */
router.put('/profile', verifyToken, async (req, res) => {
  try {
    const { name, phone, currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user.id).select('+password');
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    if (name && typeof name === 'string' && name.trim()) {
      user.name = name.trim();
    }
    if (phone !== undefined) {
      user.phone = phone ? String(phone).trim() : null;
    }

    if (newPassword) {
      if (!currentPassword) {
        return res.status(400).json({
          success: false,
          message: 'Current password is required to set a new password',
        });
      }
      const isMatch = await user.comparePassword(currentPassword);
      if (!isMatch) {
        return res.status(400).json({
          success: false,
          message: 'Current password does not match',
        });
      }
      if (newPassword.length < 6) {
        return res.status(400).json({
          success: false,
          message: 'New password must be at least 6 characters',
        });
      }
      user.password = newPassword;
    }

    await user.save();

    res.json({
      success: true,
      message: 'Profile updated successfully',
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        phone: user.phone,
        isActive: user.isActive,
      },
    });
  } catch (err) {
    console.error('Update profile error:', err);
    res.status(500).json({ success: false, message: 'Failed to update profile' });
  }
});

module.exports = router;

