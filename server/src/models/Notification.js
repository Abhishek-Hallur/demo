import mongoose from 'mongoose';
import { registerModel } from './registerModel.js';

const notificationSchema = new mongoose.Schema(
  {
    recipientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    type: {
      type: String,
      enum: [
        'trip_started',
        'bus_arriving',
        'trip_delayed',
        'student_checked_in',
        'student_pickup',
        'student_dropoff',
        'incident_alert',
        'account_status',
        'system'
      ],
      required: true
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 400
    },
    relatedTripId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Trip',
      default: null
    },
    relatedBusId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Bus',
      default: null
    },
    relatedStudentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Student',
      default: null
    },
    relatedIncidentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Incident',
      default: null
    },
    isRead: {
      type: Boolean,
      default: false
    },
    readAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true
  }
);

notificationSchema.index({ recipientId: 1, isRead: 1, createdAt: -1 });

export const Notification = registerModel('Notification', notificationSchema, 'notifications', {
  recipientId: { collection: 'users' },
  relatedStudentId: { collection: 'students' },
  relatedBusId: { collection: 'buses' },
  relatedTripId: { collection: 'trips' }
});
