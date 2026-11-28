import mongoose from 'mongoose'

/** One document per setting key (see config/settingsRegistry.js). */
const settingSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    value: mongoose.Schema.Types.Mixed,
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'AdminUser' },
  },
  { timestamps: true }
)

export default mongoose.model('Setting', settingSchema)
