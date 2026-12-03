import mongoose from 'mongoose'

const { Schema, model } = mongoose

/**
 * Blood request to a blood bank (Phase 9). A registered bank answers from its
 * Blood Bank panel (/blood-bank); for other banks the operations team answers:
 * pending → accepted (units reserved) | declined → collected; or cancelled.
 */
export const BLOOD_STATUSES = ['pending', 'accepted', 'declined', 'collected', 'cancelled']
export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-']
export const BLOOD_COMPONENTS = ['Whole blood', 'Red cells (PRBC)', 'Platelets', 'Plasma (FFP)']

const bloodRequestSchema = new Schema(
  {
    code: { type: String, required: true, unique: true }, // LL-B-12345
    customer: { type: Schema.Types.ObjectId, ref: 'CustomerAccount', required: true },
    status: { type: String, enum: BLOOD_STATUSES, default: 'pending' },
    group: { type: String, enum: BLOOD_GROUPS, required: true },
    component: { type: String, enum: BLOOD_COMPONENTS, required: true },
    units: { type: Number, required: true },
    urgency: { type: String, enum: ['Critical', 'Urgent', 'Planned'], default: 'Urgent' },
    bank: { code: String, name: String, area: String, city: String, phone: String, address: String },
    patient: String,
    hospital: String,
    hasPrescription: Boolean,
    contactPhone: String,
    reservedUntil: Date,
    /** 4-digit code the customer shows at the bank's counter to collect reserved units. */
    collectCode: String,
    bankNote: String,
    cancelReason: String,
    cancelledBy: String,
    timeline: [{ _id: false, status: String, at: { type: Date, default: Date.now }, by: String, note: String }],
  },
  { timestamps: true }
)
bloodRequestSchema.index({ customer: 1, createdAt: -1 })
bloodRequestSchema.index({ status: 1, urgency: 1, createdAt: 1 })

export default model('BloodRequest', bloodRequestSchema)
