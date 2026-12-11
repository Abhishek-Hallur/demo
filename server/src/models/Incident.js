import mongoose from 'mongoose';
import { registerModel } from './registerModel.js';

const incidentSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Incident title is required'],
      trim: true,
      minlength: 3,
      maxlength: 120
    },
    description: {
      type: String,
      required: [true, 'Incident description is required'],
      trim: true,
      minlength: 5,
      maxlength: 1000
    },
    severity: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical'],
      required: true
    },
    category: {
      type: String,
      enum: ['delay', 'mechanical', 'breakdown', 'traffic', 'medical', 'safety', 'behavior', 'other'],
      required: true
    },
    status: {
      type: String,
      enum: ['open', 'investigating', 'resolved'],
      default: 'open'
    },
    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    busId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Bus',
      default: null
    },
    tripId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Trip',
      default: null
    },
    locationLabel: {
      type: String,
      trim: true,
      maxlength: 120
    },
    attachmentUrl: {
      type: String,
      trim: true
    },
    resolvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    resolvedAt: {
      type: Date,
      default: null
    },
    resolutionNotes: {
      type: String,
      trim: true,
      maxlength: 500
    }
  },
  {
    timestamps: true
  }
);

incidentSchema.index({ status: 1, severity: 1, createdAt: -1 });
incidentSchema.index({ busId: 1 });
incidentSchema.index({ reportedBy: 1 });

export const Incident = registerModel('Incident', incidentSchema, 'incidents', {
  reportedBy: { collection: 'users' },
  busId: { collection: 'buses' },
  resolvedBy: { collection: 'users' }
});
