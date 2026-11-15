const mongoose = require('mongoose');

/**
 * Trip schema — represents one complete bus journey (start to end).
 * Stores the full location history and boarding/deboarding record.
 */
const tripSchema = new mongoose.Schema(
  {
    // The bus performing this trip
    busId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Bus',
      required: [true, 'Bus ID is required'],
    },

    // The driver operating the bus on this trip
    driverId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Driver ID is required'],
    },

    // The route being followed on this trip
    routeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Route',
      required: [true, 'Route ID is required'],
    },

    // When the trip was started
    startTime: {
      type: Date,
      default: Date.now,
    },

    // When the trip was ended (null while active)
    endTime: {
      type: Date,
      default: null,
    },

    // Lifecycle status of the trip
    status: {
      type: String,
      enum: ['active', 'completed', 'aborted'],
      default: 'active',
    },

    /**
     * GPS breadcrumb trail — each entry is a location snapshot.
     * Pushed from the driver's device via Socket.IO events.
     * Array grows during the trip; not capped to preserve full history.
     */
    locationHistory: [
      {
        lat: { type: Number, required: true },
        lng: { type: Number, required: true },
        speed: { type: Number, default: 0 }, // km/h
        timestamp: { type: Date, default: Date.now },
      },
    ],

    // Students who were scanned as boarded during this trip
    studentsBoarded: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Student',
      },
    ],

    /**
     * Students who boarded but were NOT deboarded at the end of the trip.
     * Populated on trip end — triggers missed-child alerts.
     */
    studentsNotDeboarded: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Student',
      },
    ],

    // Whether the driver confirmed the bus was physically empty at trip end
    busEmptyConfirmed: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

// Compound indexes for fast lookup of active trips by bus or driver
tripSchema.index({ busId: 1, status: 1 });
tripSchema.index({ driverId: 1, status: 1 });

const Trip = mongoose.model('Trip', tripSchema);
module.exports = Trip;

