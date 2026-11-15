const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { signToken } = require('../utils/jwt');

/**
 * User schema — represents admin, driver, and parent accounts.
 * Passwords are hashed before saving using bcryptjs.
 */
const userSchema = new mongoose.Schema(
  {
    // Full name of the user
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
    },

    // Unique email used for login
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please use a valid email address'],
    },

    // Hashed password — never store plain text
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: 6,
      select: false, // Exclude from query results by default
    },

    // Role determines dashboard access and permissions
    role: {
      type: String,
      enum: ['admin', 'driver', 'parent'],
      required: [true, 'Role is required'],
    },

    // Contact phone number (optional)
    phone: {
      type: String,
      trim: true,
      default: null,
    },

    // Whether this account is active (admins can deactivate)
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true, // Adds createdAt and updatedAt automatically
  }
);

/**
 * Pre-save hook: hash password before saving if it has been modified.
 * Uses bcrypt with salt rounds of 10.
 */
userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();

  try {
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (err) {
    next(err);
  }
});

/**
 * Instance method: compare a plain-text password against the stored hash.
 * @param {string} candidatePassword - The plain-text password to test
 * @returns {Promise<boolean>} True if match, false otherwise
 */
userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

/**
 * Instance method: generate a signed JWT for this user.
 * @returns {string} Signed JWT token
 */
userSchema.methods.generateToken = function () {
  return signToken({
    id: this._id,
    role: this.role,
    name: this.name,
    email: this.email,
  });
};

const User = mongoose.model('User', userSchema);
module.exports = User;

