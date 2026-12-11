import mongoose from 'mongoose';
import { registerModel } from './registerModel.js';

const locationSchema = new mongoose.Schema(
  {
    lat: { type: Number, min: -90, max: 90, required: true },
    lng: { type: Number, min: -180, max: 180, required: true },
    speedKmh: { type: Number, min: 0, max: 140, default: null },
    heading: { type: Number, min: 0, max: 360, default: null },
    updatedAt: { type: Date, default: Date.now }
  },
  { _id: false }
);

const busSchema = new mongoose.Schema(
  {
    busNumber: {
      type: String,
      required: [true, 'Bus number is required'],
      trim: true,
      uppercase: true,
      match: [/^[A-Z0-9-]+$/, 'Bus number must use letters, numbers, or hyphens']
    },
    plateNumber: {
      type: String,
      required: [true, 'Plate number is required'],
      trim: true,
      uppercase: true
    },
    capacity: {
      type: Number,
      required: true,
      min: 5,
      max: 100
    },
    status: {
      type: String,
      enum: ['active', 'maintenance', 'inactive'],
      default: 'active'
    },
    driverId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    assignedRouteId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Route',
      default: null
    },
    currentLocation: {
      type: locationSchema,
      default: null
    },
    photoUrl: {
      type: String,
      trim: true
    }
  },
  {
    timestamps: true
  }
);

busSchema.index({ busNumber: 1 }, { unique: true });
busSchema.index({ plateNumber: 1 }, { unique: true });
busSchema.index({ status: 1 });
busSchema.index({ driverId: 1 });

export const Bus = registerModel('Bus', busSchema, 'buses', {
  driverId: { collection: 'users' },
  assignedRouteId: { collection: 'routes' }
});
