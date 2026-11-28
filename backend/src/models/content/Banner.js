import mongoose from 'mongoose'

/** Promotional / informational banner shown in an app or on the website. */
const bannerSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    subtitle: { type: String, trim: true, default: '' },
    imageUrl: { type: String, default: '' },
    apps: { type: [String], default: ['user'] }, // web | user | driver | partner
    placement: { type: String, default: 'home' },
    linkType: { type: String, enum: ['none', 'service', 'url'], default: 'none' },
    linkValue: { type: String, default: '' },
    sortOrder: { type: Number, default: 0 },
    active: { type: Boolean, default: true },
    startsAt: Date,
    endsAt: Date,
  },
  { timestamps: true }
)

export default mongoose.model('Banner', bannerSchema)
