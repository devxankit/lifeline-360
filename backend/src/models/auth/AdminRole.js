import mongoose from 'mongoose'

const adminRoleSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, trim: true, lowercase: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    permissions: { type: [String], default: [] },
    /** System roles (super_admin) cannot be edited or deleted. */
    isSystem: { type: Boolean, default: false },
  },
  { timestamps: true }
)

export default mongoose.model('AdminRole', adminRoleSchema)
