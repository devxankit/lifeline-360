import mongoose from 'mongoose'

const sectionSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    title: { type: String, required: true },
    paragraphs: { type: [String], default: [] },
    list: { type: [String], default: [] },
  },
  { _id: false }
)

/** Privacy policy, terms and similar documents. */
const legalPageSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, unique: true, trim: true, lowercase: true },
    title: { type: String, required: true, trim: true },
    intro: { type: String, default: '' },
    sections: { type: [sectionSchema], default: [] },
    lastUpdated: { type: String, default: '' }, // shown as written, e.g. "22 October 2026"
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
)

export default mongoose.model('LegalPage', legalPageSchema)
