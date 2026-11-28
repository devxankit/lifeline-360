import mongoose from 'mongoose'

/**
 * Anyone who signs in to a mobile app with phone + OTP. One person, one phone,
 * one document — the `roles` array says which apps they may use:
 *   customer  → User app
 *   driver    → Driver app
 *   vendor / caretaker → Partner app
 * Role-specific profiles (Driver, Vendor, Caretaker…) arrive in Phase 4 and
 * reference this document.
 */
export const APP_ROLES = ['customer', 'driver', 'vendor', 'caretaker', 'lab', 'blood_bank']
export const USER_STATUSES = ['active', 'blocked', 'deleted']

const userSchema = new mongoose.Schema(
  {
    phone: { type: String, required: true, unique: true, trim: true }, // E.164, e.g. +919876543210
    name: { type: String, trim: true, default: '' },
    email: { type: String, trim: true, lowercase: true, default: '' },
    gender: { type: String, enum: ['', 'Male', 'Female', 'Other'], default: '' },
    dob: { type: String, default: '' }, // YYYY-MM-DD
    bloodGroup: { type: String, default: '' },
    avatarUrl: { type: String, default: '' },
    language: { type: String, default: 'en' },
    roles: { type: [{ type: String, enum: APP_ROLES }], default: ['customer'] },
    status: { type: String, enum: USER_STATUSES, default: 'active' },
    blockedReason: { type: String, default: '' },
    profileCompleted: { type: Boolean, default: false },
    lastLoginAt: Date,
  },
  { timestamps: true }
)

userSchema.methods.toPublic = function toPublic() {
  return {
    id: this._id,
    phone: this.phone,
    name: this.name,
    email: this.email,
    gender: this.gender,
    dob: this.dob,
    bloodGroup: this.bloodGroup,
    avatarUrl: this.avatarUrl,
    language: this.language,
    roles: this.roles,
    status: this.status,
    profileCompleted: this.profileCompleted,
    createdAt: this.createdAt,
  }
}

export default mongoose.model('User', userSchema)
