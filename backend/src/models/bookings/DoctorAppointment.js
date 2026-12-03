import mongoose from 'mongoose'

const { Schema, model } = mongoose

/**
 * Doctor consultation (Phase 9): clinic visit or video, in one of the doctor's
 * slots. booked → completed | no_show | cancelled. A slot can be held by only
 * one live appointment (unique index on doctor + start time while `holdsSlot`).
 */
export const APPOINTMENT_STATUSES = ['booked', 'completed', 'no_show', 'cancelled']

const appointmentSchema = new Schema(
  {
    code: { type: String, required: true, unique: true }, // LL-D-12345
    customer: { type: Schema.Types.ObjectId, ref: 'CustomerAccount', required: true },
    status: { type: String, enum: APPOINTMENT_STATUSES, default: 'booked' },
    doctor: { code: String, name: String, role: String, clinic: String, area: String, city: String },
    mode: { type: String, enum: ['clinic', 'video'], required: true },
    date: { type: String, required: true }, // YYYY-MM-DD
    time: { type: String, required: true }, // HH:mm
    startAt: { type: Date, required: true },
    minutes: { type: Number, default: 15 },
    holdsSlot: { type: Boolean, default: true },
    patient: { name: String, age: Number, gender: String, relation: String, symptoms: String },
    fee: Number,
    memberDiscount: { type: Number, default: 0 },
    total: Number,
    paymentMethod: { type: String, enum: ['online', 'cash'], default: 'online' },
    videoRoom: String,
    doctorNotes: String,
    payment: { status: { type: String, enum: ['due', 'paid'], default: 'due' }, method: String, paymentId: Schema.Types.ObjectId, amount: Number, discount: Number },
    cancelReason: String,
    cancelledBy: String,
    timeline: [{ _id: false, status: String, at: { type: Date, default: Date.now }, by: String, note: String }],
  },
  { timestamps: true }
)
appointmentSchema.index({ 'doctor.code': 1, startAt: 1 }, { unique: true, partialFilterExpression: { holdsSlot: true } })
appointmentSchema.index({ customer: 1, startAt: -1 })
appointmentSchema.index({ status: 1, startAt: 1 })

export default model('DoctorAppointment', appointmentSchema)
