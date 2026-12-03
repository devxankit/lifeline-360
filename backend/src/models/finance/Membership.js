import mongoose from 'mongoose'

const { Schema, model } = mongoose

/**
 * A customer's membership (Phase 9). `pending` until paid; `active` from
 * startsAt to validTill; renewals stack on the current end date.
 */
export const MEMBERSHIP_STATUSES = ['pending', 'active', 'expired', 'cancelled']

const membershipSchema = new Schema(
  {
    customer: { type: Schema.Types.ObjectId, ref: 'CustomerAccount', required: true },
    memberId: { type: String, required: true, unique: true }, // LL-MEM-123456
    plan: { code: String, name: String, price: Number, durationDays: Number, familyMembers: Number },
    status: { type: String, enum: MEMBERSHIP_STATUSES, default: 'pending' },
    startsAt: Date,
    validTill: Date,
    autoRenew: { type: Boolean, default: false },
    members: [{ _id: false, name: String, relation: String, age: Number }],
    /** Renewal that extends an active membership (paid → its dates are added on). */
    renewalOf: { type: Schema.Types.ObjectId, ref: 'Membership' },
    payment: { status: { type: String, enum: ['due', 'paid'], default: 'due' }, method: String, paymentId: Schema.Types.ObjectId, amount: Number, discount: Number },
    cancelledAt: Date,
    cancelReason: String,
  },
  { timestamps: true }
)
membershipSchema.index({ customer: 1, status: 1, validTill: -1 })

export default model('Membership', membershipSchema)
