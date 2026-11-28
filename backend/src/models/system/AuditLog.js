import mongoose from 'mongoose'

/** Append-only record of every admin write and every admin sign-in. */
const auditLogSchema = new mongoose.Schema(
  {
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'AdminUser' },
    actorName: String,
    actorEmail: String,
    action: { type: String, required: true }, // e.g. 'staff.create', 'auth.login'
    entity: String, // e.g. 'AdminUser'
    entityId: String,
    before: mongoose.Schema.Types.Mixed,
    after: mongoose.Schema.Types.Mixed,
    meta: mongoose.Schema.Types.Mixed,
    ip: String,
    userAgent: String,
  },
  { timestamps: { createdAt: true, updatedAt: false } }
)

auditLogSchema.index({ createdAt: -1 })
auditLogSchema.index({ actor: 1, createdAt: -1 })
auditLogSchema.index({ action: 1 })

export default mongoose.model('AuditLog', auditLogSchema)
