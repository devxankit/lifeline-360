import mongoose from 'mongoose'

/**
 * A refresh token, stored only as a SHA-256 hash. Each refresh rotates it:
 * the old one is revoked and a new one issued in the same `family`. If a revoked
 * token is ever presented again, the whole family is revoked (token theft).
 */
const refreshTokenSchema = new mongoose.Schema(
  {
    subjectType: { type: String, enum: ['user', 'admin'], required: true },
    subject: { type: mongoose.Schema.Types.ObjectId, required: true },
    /** Which app the user signed in from: user | driver | partner | admin. */
    app: { type: String, required: true },
    /** App users: which login collection the subject lives in (customer | driver | vendor | caretaker | lab | blood_bank). */
    account: { type: String, default: '' },
    tokenHash: { type: String, required: true, unique: true },
    family: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    revokedAt: Date,
    replacedBy: String,
    userAgent: String,
    ip: String,
  },
  { timestamps: true }
)

refreshTokenSchema.index({ subjectType: 1, subject: 1 })
refreshTokenSchema.index({ family: 1 })
refreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })

export default mongoose.model('RefreshToken', refreshTokenSchema)
