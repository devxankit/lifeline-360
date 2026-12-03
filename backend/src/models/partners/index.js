import mongoose from 'mongoose'
import { refByRoleField } from '../auth/accounts.js'

const { Schema } = mongoose

export const PARTNER_ROLES = ['driver', 'vendor', 'caretaker', 'blood_bank', 'lab']
/**
 * draft     – signing up, documents not sent yet
 * pending   – sent for review (in the admin KYC queue)
 * approved  – can work (receive trips / orders / bookings)
 * rejected  – needs changes; the partner fixes and resubmits
 * suspended – stopped by an admin after approval
 */
export const PARTNER_STATUSES = ['draft', 'pending', 'approved', 'rejected', 'suspended']
export const DOC_STATUSES = ['pending', 'approved', 'rejected']

/**
 * A person's work profile for one partner role. Driver / vendor / caretaker
 * specifics live in `details` (validated per role in validation/partnerSchemas.js).
 */
const partnerSchema = new Schema(
  {
    // The partner's login account, in the collection for `role` (driver_logins, medicine_partner_logins, …).
    user: { type: Schema.Types.ObjectId, ref: refByRoleField('role'), required: true },
    role: { type: String, enum: PARTNER_ROLES, required: true },
    status: { type: String, enum: PARTNER_STATUSES, default: 'draft' },
    displayName: { type: String, trim: true, default: '' },
    city: { type: String, trim: true, default: '' },
    area: { type: String, trim: true, default: '' },
    details: { type: Schema.Types.Mixed, default: {} },
    profileCompleted: { type: Boolean, default: false },
    bank: {
      holder: { type: String, default: '' },
      bankName: { type: String, default: '' },
      ifsc: { type: String, default: '' },
      last4: { type: String, default: '' },
      /** Full account number, AES-encrypted (utils/crypto.js). Never sent to apps. */
      accountEnc: { type: String, default: '', select: false },
    },
    submittedAt: Date,
    reviewedAt: Date,
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'AdminUser' },
    rejectionReason: { type: String, default: '' },
    approvedAt: Date,
    /** Vendors: accepting orders right now (the app's Open/Closed switch). */
    storeOpen: { type: Boolean, default: false },
    /** Caretakers: taking new requests right now (the app's Available switch). */
    available: { type: Boolean, default: false },
    /** Caretakers: weekly slots ({ mon: ['morning', ...] }) and leave days (YYYY-MM-DD). */
    availability: { schedule: { type: Schema.Types.Mixed, default: {} }, leaveDates: { type: [String], default: [] } },
  },
  { timestamps: true }
)
partnerSchema.index({ user: 1, role: 1 }, { unique: true })
partnerSchema.index({ role: 1, status: 1, submittedAt: 1 })

export const Partner = mongoose.model('Partner', partnerSchema)

/** Which documents each role must upload. Managed in Admin → KYC queue → Document types. */
const kycDocTypeSchema = new Schema(
  {
    role: { type: String, enum: PARTNER_ROLES, required: true },
    code: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    numberLabel: { type: String, default: '' }, // empty = no number asked
    needsExpiry: { type: Boolean, default: false },
    // The number / expiry alone is accepted without a photo. Ignored when the type asks for neither.
    photoOptional: { type: Boolean, default: false },
    required: { type: Boolean, default: true },
    active: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true }
)
kycDocTypeSchema.index({ role: 1, code: 1 }, { unique: true })

export const KycDocType = mongoose.model('KycDocType', kycDocTypeSchema)

/** The latest upload of one document type by one partner (re-uploading replaces it). */
const kycDocumentSchema = new Schema(
  {
    partner: { type: Schema.Types.ObjectId, ref: 'Partner', required: true },
    type: { type: String, required: true }, // KycDocType.code
    number: { type: String, default: '' },
    expiryDate: { type: String, default: '' }, // YYYY-MM-DD
    file: { type: Schema.Types.ObjectId, ref: 'PrivateFile', default: null }, // null = sent without a photo (KycDocType.photoOptional)
    status: { type: String, enum: DOC_STATUSES, default: 'pending' },
    rejectionReason: { type: String, default: '' },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'AdminUser' },
    reviewedAt: Date,
  },
  { timestamps: true }
)
kycDocumentSchema.index({ partner: 1, type: 1 }, { unique: true })

export const KycDocument = mongoose.model('KycDocument', kycDocumentSchema)

/**
 * A private upload (KYC documents) stored in MongoDB. Never public: only its
 * owner (GET /api/v1/partner/files/:id) and admins with kyc.view
 * (GET /api/v1/admin/files/:id) can download it.
 */
const privateFileSchema = new Schema(
  {
    owner: { type: Schema.Types.ObjectId, required: true }, // the uploader's person id (see models/auth/accounts.js)
    purpose: { type: String, default: 'kyc' },
    filename: String,
    contentType: { type: String, required: true },
    size: Number,
    data: { type: Buffer, required: true, select: false },
  },
  { timestamps: true }
)

export const PrivateFile = mongoose.model('PrivateFile', privateFileSchema)
