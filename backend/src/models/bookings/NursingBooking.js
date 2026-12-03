import mongoose from 'mongoose'

const { Schema, model } = mongoose

/**
 * Nursing / caretaker booking (Phase 8).
 * searching → requested (offered to one caretaker) → accepted → on_the_way →
 * in_progress (checked in at the address) → completed (family's code).
 * Also: cancelled, no_caretaker (nobody available; retry).
 */
export const NURSING_STATUSES = ['searching', 'requested', 'accepted', 'on_the_way', 'in_progress', 'completed', 'cancelled', 'no_caretaker']
export const NURSING_ACTIVE = ['searching', 'requested', 'accepted', 'on_the_way', 'in_progress', 'no_caretaker']
/** Statuses that hold the caretaker's time (used to avoid double-booking). */
export const NURSING_HOLDS = ['requested', 'accepted', 'on_the_way', 'in_progress']

const point = { lat: Number, lng: Number }

const nursingBookingSchema = new Schema(
  {
    code: { type: String, required: true, unique: true }, // LL-N-12345
    customer: { type: Schema.Types.ObjectId, ref: 'CustomerAccount', required: true },
    status: { type: String, enum: NURSING_STATUSES, default: 'searching' },
    service: { code: String, name: String },
    package: { code: String, label: String, price: Number, note: String },
    hours: { type: Number, default: 12 }, // per day
    days: { type: Number, default: 1 },
    startAt: { type: Date, required: true },
    endAt: { type: Date, required: true },
    patient: { name: String, age: Number, gender: String, relation: String, condition: String },
    careNotes: [String],
    address: { label: String, line: { type: String, required: true }, area: String, city: String, pincode: String, location: point },
    paymentMethod: { type: String, enum: ['cash', 'online'], default: 'online' },
    amount: Number,
    commission: Number,
    commissionPercent: Number,
    caretakerShare: Number,
    /** Customer's choice; offered first when free. */
    preferredCaretaker: { type: Schema.Types.ObjectId, ref: 'CaretakerAccount' },
    caretaker: { type: Schema.Types.ObjectId, ref: 'CaretakerAccount' },
    caretakerSnapshot: { name: String, title: String, phone: String },
    offer: { caretaker: { type: Schema.Types.ObjectId, ref: 'CaretakerAccount' }, expiresAt: Date },
    offers: [
      {
        _id: false,
        caretaker: { type: Schema.Types.ObjectId, ref: 'CaretakerAccount' },
        distanceKm: Number,
        offeredAt: Date,
        response: { type: String, enum: ['accepted', 'declined', 'timeout', 'withdrawn'] },
        reason: String,
        at: Date,
      },
    ],
    tasks: [{ _id: false, id: String, label: String, time: String, done: { type: Boolean, default: false }, doneAt: Date }],
    shiftNotes: { type: String, default: '' }, // caretaker's notes for the family
    checkIn: { at: Date, location: point, distanceM: Number, outsideGeofence: Boolean },
    startedAt: Date,
    completedAt: Date,
    /** 4-digit code the family gives the caretaker at the end of the shift. */
    completionOtp: String,
    cashCollected: Boolean,
    payment: { status: { type: String, enum: ['due', 'paid'] }, method: { type: String, enum: ['online', 'cash'] }, paymentId: Schema.Types.ObjectId, amount: Number, discount: Number },
    rating: { stars: Number, text: String, at: Date, hidden: { type: Boolean, default: false }, hiddenReason: String },
    /** Why nobody was offered the booking (set with status no_caretaker; cleared on retry). */
    noMatchReason: String,
    cancelReason: String,
    cancelledBy: String,
    timeline: [{ _id: false, status: String, at: { type: Date, default: Date.now }, by: String, note: String }],
  },
  { timestamps: true }
)
nursingBookingSchema.index({ customer: 1, createdAt: -1 })
nursingBookingSchema.index({ caretaker: 1, status: 1, startAt: 1 })
nursingBookingSchema.index({ 'offer.caretaker': 1, status: 1 })
nursingBookingSchema.index({ status: 1, createdAt: -1 })

export default model('NursingBooking', nursingBookingSchema)
