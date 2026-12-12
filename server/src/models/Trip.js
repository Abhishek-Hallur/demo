import mongoose from 'mongoose';
import { registerModel } from './registerModel.js';

const tripLocationSchema = new mongoose.Schema(
  {
    lat: { type: Number, min: -90, max: 90, required: true },
    lng: { type: Number, min: -180, max: 180, required: true },
    speedKmh: { type: Number, min: 0, max: 140, default: null },
    updatedAt: { type: Date, default: Date.now }
  },
  { _id: false }
);

const studentCheckinSchema = new mongoose.Schema(
  {
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Student',
      required: true
    },
    stopId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null
    },
    status: {
      type: String,
      enum: ['pending', 'checked_in', 'picked_up', 'dropped_off', 'absent'],
      default: 'pending'
    },
    updatedAt: {
      type: Date,
      default: Date.now
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    }
  },
  { _id: false }
);

const tripSchema = new mongoose.Schema(
  {
    busId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Bus',
      required: true
    },
    routeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Route',
      required: true
    },
    driverId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    status: {
      type: String,
      enum: ['scheduled', 'in_progress', 'delayed', 'completed', 'cancelled'],
      default: 'scheduled'
    },
    scheduledStartAt: {
      type: Date,
      default: Date.now
    },
    startedAt: {
      type: Date,
      default: null
    },
    endedAt: {
      type: Date,
      default: null
    },
    delayMinutes: {
      type: Number,
      min: 0,
      max: 240,
      default: 0
    },
    delayReason: {
      type: String,
      trim: true,
      maxlength: 240
    },
    currentStopOrder: {
      type: Number,
      min: 0,
      default: 0
    },
    currentLocation: {
      type: tripLocationSchema,
      default: undefined
    },
    studentCheckins: {
      type: [studentCheckinSchema],
      default: []
    }
  },
  {
    timestamps: true
  }
);

tripSchema.index({ status: 1, scheduledStartAt: -1 });
tripSchema.index({ busId: 1, startedAt: -1 });
tripSchema.index({ driverId: 1, status: 1 });
tripSchema.index({ routeId: 1 });

export const Trip = registerModel('Trip', tripSchema, 'trips', {
  busId: { collection: 'buses' },
  routeId: { collection: 'routes' },
  driverId: { collection: 'users' },
  'studentCheckins.studentId': { collection: 'students', arrayField: 'studentCheckins', field: 'studentId' }
});
