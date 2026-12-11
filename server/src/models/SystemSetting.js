import mongoose from 'mongoose';
import { registerModel } from './registerModel.js';

const systemSettingSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: 'platform'
    },
    schoolName: {
      type: String,
      required: true,
      trim: true,
      default: 'Your school'
    },
    supportEmail: {
      type: String,
      trim: true,
      default: ''
    },
    supportPhone: {
      type: String,
      trim: true,
      default: ''
    },
    delayAlertThresholdMinutes: {
      type: Number,
      min: 1,
      max: 120,
      default: 5
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    }
  },
  {
    timestamps: true
  }
);

systemSettingSchema.index({ key: 1 }, { unique: true });

export const SystemSetting = registerModel('SystemSetting', systemSettingSchema, 'systemSettings', {
  updatedBy: { collection: 'users' }
});
