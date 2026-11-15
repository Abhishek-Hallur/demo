const mongoose = require('mongoose');

/**
 * Route schema — represents a named bus route with an ordered list of stops.
 * Stops are stored as references to Stop documents.
 */
const routeSchema = new mongoose.Schema(
  {
    // Human-readable route name (e.g. "Morning Route A - Sector 15")
    name: {
      type: String,
      required: [true, 'Route name is required'],
      trim: true,
    },

    // Ordered array of stop references. Front of array = first pickup.
    stops: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Stop',
      },
    ],

    // Approximate total distance in kilometres
    totalDistanceKm: {
      type: Number,
      default: 0,
      min: 0,
    },

    // Approximate total trip duration in minutes
    estimatedDurationMin: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  {
    timestamps: true,
  }
);

const Route = mongoose.model('Route', routeSchema);
module.exports = Route;

