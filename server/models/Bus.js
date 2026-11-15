const mongoose = require('mongoose');

/**
 * Bus schema — represents a physical school bus in the fleet.
 * Tracks real-time location, assignment, and trip status.
 */
const busSchema = new mongoose.Schema(
  {
    // Human-readable bus identifier (e.g. "BUS-001")
    busNumber: {
      type: String,
      required: [true, 'Bus number is required'],
      unique: true,
      trim: true,
    },

    // Vehicle license plate number
    plateNumber: {
      type: String,
      required: [true, 'Plate number is required'],
      trim: true,
    },

    // The driver currently assigned to this bus
    driverId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },

    // The route this bus is assigned to
    routeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Route',
      default: null,
    },

    // Maximum passenger capacity
    capacity: {
      type: Number,
      required: [true, 'Capacity is required'],
      min: 1,
    },

    // Real-time GPS coordinates (updated via Socket.IO from driver app)
    currentLat: {
      type: Number,
      default: null,
    },
    currentLng: {
      type: Number,
      default: null,
    },

    // Current speed in km/h (from GPS)
    currentSpeed: {
      type: Number,
      default: 0,
    },

    // Whether this bus is active/operational
    isActive: {
      type: Boolean,
      default: true,
    },

    // Current trip lifecycle state
    tripStatus: {
      type: String,
      enum: ['idle', 'on_trip', 'completed'],
      default: 'idle',
    },

    // Timestamp of the last GPS update
    lastUpdated: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Compound index for driver's active bus lookup
busSchema.index({ driverId: 1, isActive: 1 });

const Bus = mongoose.model('Bus', busSchema);
module.exports = Bus;

