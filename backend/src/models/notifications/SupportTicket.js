import mongoose from 'mongoose'

const { Schema, model } = mongoose

/** A help request from any app (Phase 10): a conversation between the person and the support team. */
export const TICKET_STATUSES = ['open', 'waiting_customer', 'resolved', 'closed']
export const TICKET_CATEGORIES = ['booking', 'payment', 'account', 'safety', 'partner', 'other']

const ticketSchema = new Schema(
  {
    code: { type: String, required: true, unique: true }, // LL-T-12345
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    app: { type: String, enum: ['user', 'driver', 'partner'], required: true },
    category: { type: String, enum: TICKET_CATEGORIES, default: 'other' },
    subject: { type: String, required: true },
    booking: { service: String, id: String, code: String },
    status: { type: String, enum: TICKET_STATUSES, default: 'open' },
    priority: { type: String, enum: ['normal', 'high'], default: 'normal' },
    assignedTo: { type: Schema.Types.ObjectId, ref: 'AdminUser' },
    messages: [
      {
        _id: false,
        from: { type: String, enum: ['customer', 'staff'], required: true },
        staff: { type: Schema.Types.ObjectId, ref: 'AdminUser' },
        staffName: String,
        text: { type: String, required: true },
        at: { type: Date, default: Date.now },
      },
    ],
    lastMessageAt: { type: Date, default: Date.now },
    unreadForUser: { type: Boolean, default: false },
    unreadForStaff: { type: Boolean, default: true },
    resolvedAt: Date,
    rating: { type: Number, min: 1, max: 5 },
  },
  { timestamps: true }
)
ticketSchema.index({ user: 1, lastMessageAt: -1 })
ticketSchema.index({ status: 1, lastMessageAt: -1 })

export default model('SupportTicket', ticketSchema)
