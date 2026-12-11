import mongoose from 'mongoose';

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
      default: 'Oakridge Preparatory Academy'
    },
    supportEmail: {
      type: String,
      required: true,
      trim: true,
      default: 'transport@saferoad.edu'
    },
    supportPhone: {
      type: String,
      trim: true,
      default: '+1 (555) 234-8900'
    },
    delayAlertThresholdMinutes: {
      type: Number,
      min: 1,
      max: 120,
      default: 5
    },
    simulationStepMeters: {
      type: Number,
      min: 50,
      max: 2000,
      default: 350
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

export const SystemSetting = mongoose.model('SystemSetting', systemSettingSchema);
