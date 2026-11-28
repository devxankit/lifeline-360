import mongoose from 'mongoose'

export const ENQUIRY_KINDS = ['contact', 'partner', 'ambulance', 'blood']
export const ENQUIRY_STATUSES = ['new', 'in_progress', 'resolved', 'spam']

/** A website form submission. `data` holds the validated form fields. */
const enquirySchema = new mongoose.Schema(
  {
    kind: { type: String, enum: ENQUIRY_KINDS, required: true },
    name: { type: String, default: '' },
    phone: { type: String, default: '' },
    email: { type: String, default: '' },
    data: { type: mongoose.Schema.Types.Mixed, default: {} },
    status: { type: String, enum: ENQUIRY_STATUSES, default: 'new' },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'AdminUser' },
    notes: [
      {
        text: String,
        by: { type: mongoose.Schema.Types.ObjectId, ref: 'AdminUser' },
        byName: String,
        at: { type: Date, default: Date.now },
      },
    ],
    source: { type: String, default: 'website' },
    ip: String,
    userAgent: String,
  },
  { timestamps: true }
)

enquirySchema.index({ status: 1, createdAt: -1 })
enquirySchema.index({ kind: 1, createdAt: -1 })

export default mongoose.model('Enquiry', enquirySchema)
