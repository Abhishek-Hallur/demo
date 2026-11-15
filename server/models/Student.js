const mongoose = require('mongoose');

/**
 * Student schema — represents a child enrolled in the bus tracking system.
 * Each student has a parent, an assigned stop, and an assigned bus.
 * A unique QR code is generated on creation for boarding scanning.
 */
const studentSchema = new mongoose.Schema(
  {
    // Student's full name
    name: {
      type: String,
      required: [true, 'Student name is required'],
      trim: true,
    },

    // Parent/guardian account that can track this student
    parentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Parent ID is required'],
    },

    // The bus stop where this student boards/deboarded
    stopId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Stop',
      required: [true, 'Stop ID is required'],
    },

    // The assigned bus for this student
    busId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Bus',
      required: [true, 'Bus ID is required'],
    },

    // Base64-encoded QR code image data URL (generated on creation via qrcode library)
    qrCode: {
      type: String,
      default: null,
    },

    // Current boarding state for today's active trip
    boardingStatus: {
      type: String,
      enum: ['waiting', 'boarded', 'deboarded'],
      default: 'waiting',
    },

    // Timestamp when student was scanned as boarded
    boardedAt: {
      type: Date,
      default: null,
    },

    // Timestamp when student was scanned as deboarded
    // Note: 'deboaredAt' kept intentionally to match spec (typo in spec preserved)
    deboaredAt: {
      type: Date,
      default: null,
    },

    // School grade / class (e.g. "5A", "10B")
    grade: {
      type: String,
      trim: true,
      default: null,
    },

    // Unique roll number assigned by the school
    rollNumber: {
      type: String,
      required: [true, 'Roll number is required'],
      unique: true,
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

// Indexes for fast parent child lookup and bus manifest queries
studentSchema.index({ parentId: 1 });
studentSchema.index({ busId: 1 });

const Student = mongoose.model('Student', studentSchema);
module.exports = Student;

