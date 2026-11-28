import mongoose from 'mongoose'

/** A service area: which pincodes we serve and which services are live there. */
const zoneSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    state: { type: String, trim: true, default: '' },
    pincodes: { type: [String], default: [] },
    services: { type: [String], default: [] },
    active: { type: Boolean, default: true },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
)

zoneSchema.index({ pincodes: 1 })

export default mongoose.model('Zone', zoneSchema)
