import mongoose from 'mongoose';
import { registerModel } from './registerModel.js';

const stopSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Stop name is required'],
      trim: true,
      minlength: 2,
      maxlength: 100
    },
    address: {
      type: String,
      trim: true,
      maxlength: 160
    },
    lat: {
      type: Number,
      required: true,
      min: -90,
      max: 90
    },
    lng: {
      type: Number,
      required: true,
      min: -180,
      max: 180
    },
    order: {
      type: Number,
      required: true,
      min: 1,
      max: 100
    },
    scheduledOffsetMinutes: {
      type: Number,
      required: true,
      min: 0,
      max: 300
    },
    stopType: {
      type: String,
      enum: ['pickup', 'dropoff', 'both'],
      default: 'both'
    }
  },
  { _id: true }
);

const routeSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Route name is required'],
      trim: true,
      minlength: 2,
      maxlength: 100
    },
    code: {
      type: String,
      required: [true, 'Route code is required'],
      trim: true,
      uppercase: true,
      match: [/^[A-Z0-9-]+$/, 'Route code must contain only uppercase letters, numbers, and hyphens']
    },
    description: {
      type: String,
      trim: true,
      maxlength: 400
    },
    direction: {
      type: String,
      enum: ['morning_pickup', 'afternoon_dropoff'],
      required: true
    },
    estimatedDurationMinutes: {
      type: Number,
      required: true,
      min: 5,
      max: 300
    },
    isActive: {
      type: Boolean,
      default: true
    },
    stops: {
      type: [stopSchema],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length >= 2 && arr.length <= 30,
        message: 'A route must have between 2 and 30 stops'
      }
    }
  },
  {
    timestamps: true
  }
);

routeSchema.index({ code: 1 }, { unique: true });
routeSchema.index({ isActive: 1, direction: 1 });

export const Route = registerModel('Route', routeSchema, 'routes');
