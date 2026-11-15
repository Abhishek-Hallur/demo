const mongoose = require('mongoose');

/**
 * Stop schema — represents a single bus stop on a route.
 * Stops are ordered by their sequence number within a route.
 */
const stopSchema = new mongoose.Schema(
  {
    // Display name of the stop (e.g. "Green Park Colony Gate")
    name: {
      type: String,
      required: [true, 'Stop name is required'],
      trim: true,
    },

    // Latitude of the stop location
    lat: {
      type: Number,
      required: [true, 'Latitude is required'],
      min: [-90, 'Latitude must be >= -90'],
      max: [90, 'Latitude must be <= 90'],
    },

    // Longitude of the stop location
    lng: {
      type: Number,
      required: [true, 'Longitude is required'],
      min: [-180, 'Longitude must be >= -180'],
      max: [180, 'Longitude must be <= 180'],
    },

    // Order of this stop along the route (1 = first pickup)
    sequence: {
      type: Number,
      required: [true, 'Sequence is required'],
      min: 1,
    },

    // Expected arrival time at this stop (HH:MM 24-hour format, e.g. "08:15")
    estimatedArrivalTime: {
      type: String,
      default: null,
      match: [/^\d{2}:\d{2}$/, 'Time must be in HH:MM format'],
    },
  },
  {
    timestamps: true,
  }
);

const Stop = mongoose.model('Stop', stopSchema);
module.exports = Stop;

