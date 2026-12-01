import { z } from 'zod'
import { PARTNER_ROLES } from '../models/partners/index.js'

const text = (max = 120) => z.string().trim().max(max).default('')
const req = (what, max = 120) => z.string({ error: `Enter ${what}` }).trim().min(1, `Enter ${what}`).max(max)
const list = (max = 20) => z.array(z.string().trim().min(1).max(60)).max(max).default([])
const years = z.coerce.number({ error: 'Enter a number' }).int().min(0, 'Cannot be negative').max(60, 'That looks too high').default(0)
const time = z.string().trim().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use 24-hour time, e.g. 09:00')

/** Indian vehicle number, e.g. KA01AB1234 / KA 01 AB 1234 / 22BH1234AA. Stored without spaces, upper-case. */
const plate = z
  .string({ error: 'Enter the vehicle number' })
  .trim()
  .transform((v) => v.toUpperCase().replace(/[\s-]/g, ''))
  .refine((v) => /^[A-Z]{2}\d{1,2}[A-Z]{0,3}\d{4}$/.test(v) || /^\d{2}BH\d{4}[A-Z]{1,2}$/.test(v), 'Enter a valid vehicle number, e.g. KA01AB1234')

const GSTIN = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/

/** Role-specific profile. `displayName` is the name shown to customers and admins. */
export const PROFILE_SCHEMAS = {
  driver: z.object({
    displayName: req('your full name', 80),
    city: req('your city', 80),
    area: text(80),
    details: z.object({
      email: z.union([z.literal(''), z.string().trim().toLowerCase().email('Enter a valid email')]).default(''),
      experienceYears: years,
      languages: list(10),
      vehicle: z
        .object({
          type: req('the ambulance type', 40), // AmbulanceType.code, checked in the controller
          plate,
          model: req('the vehicle model', 80),
          year: z.coerce.number().int().min(1990, 'Too old').max(new Date().getFullYear() + 1, 'Check the year').optional(),
          equipment: list(30),
        })
        .optional(),
    }),
  }),
  vendor: z.object({
    displayName: req('the store name', 100),
    city: req('the city', 80),
    area: req('the area', 80),
    details: z.object({
      ownerName: req('the owner’s name', 80),
      pharmacistName: text(80),
      pharmacistReg: text(60),
      drugLicence: text(60),
      gstin: z
        .string()
        .trim()
        .toUpperCase()
        .refine((v) => v === '' || GSTIN.test(v), 'Enter a valid 15-character GSTIN')
        .default(''),
      address: req('the store address', 300),
      pincode: z.string().trim().regex(/^\d{6}$/, 'Enter a 6-digit pincode'),
      opensAt: time.default('09:00'),
      closesAt: time.default('21:00'),
      deliveryRadiusKm: z.coerce.number().min(1, 'At least 1 km').max(50, 'At most 50 km').default(5),
      /** Shop position (from the phone's GPS at the counter) — used to route nearby orders. */
      location: z.object({ lat: z.coerce.number().min(-90).max(90), lng: z.coerce.number().min(-180).max(180) }).optional(),
    }),
  }),
  caretaker: z.object({
    displayName: req('your full name', 80),
    city: req('your city', 80),
    area: req('your area', 80),
    details: z.object({
      title: req('your qualification', 80), // e.g. Registered nurse (GNM)
      councilReg: text(60),
      experienceYears: years,
      languages: list(10),
      skills: list(30),
      bio: text(1000),
      /** Nursing service codes offered (empty = all). */
      services: list(30),
      /** Home base, from the phone's GPS — used to offer nearby bookings. */
      location: z.object({ lat: z.coerce.number().min(-90).max(90), lng: z.coerce.number().min(-180).max(180) }).optional(),
    }),
  }),
}

export const bankSchema = z.object({
  holder: req('the account holder’s name', 100),
  bankName: req('the bank name', 100),
  ifsc: z
    .string({ error: 'Enter the IFSC' })
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, 'Enter a valid 11-character IFSC, e.g. HDFC0001234'),
  accountNumber: z
    .string({ error: 'Enter the account number' })
    .trim()
    .regex(/^\d{9,18}$/, 'Account numbers are 9 to 18 digits'),
})

/** Text fields sent with a document upload (multipart). */
export const documentFieldsSchema = z.object({
  number: z.string().trim().max(60).default(''),
  expiryDate: z
    .string()
    .trim()
    .refine((v) => v === '' || /^\d{4}-\d{2}-\d{2}$/.test(v), 'Use the format YYYY-MM-DD')
    .default(''),
})

export const reviewDocSchema = z
  .object({ decision: z.enum(['approve', 'reject']), reason: z.string().trim().max(500).default('') })
  .refine((v) => v.decision === 'approve' || v.reason, { path: ['reason'], message: 'Tell the partner what to fix' })

export const reviewPartnerSchema = z
  .object({ decision: z.enum(['approve', 'reject', 'suspend', 'reinstate']), reason: z.string().trim().max(500).default('') })
  .refine((v) => !['reject', 'suspend'].includes(v.decision) || v.reason, { path: ['reason'], message: 'Give a reason — the partner sees it' })

export const docTypeSchema = z.object({
  role: z.enum(PARTNER_ROLES),
  code: z
    .string({ error: 'Enter a code' })
    .trim()
    .min(1, 'Enter a code')
    .max(40)
    .regex(/^[a-z0-9_-]+$/i, 'Letters, numbers, - and _ only'),
  title: req('a title', 120),
  description: text(300),
  numberLabel: text(60),
  needsExpiry: z.boolean().default(false),
  photoOptional: z.boolean().default(false),
  required: z.boolean().default(true),
  active: z.boolean().default(true),
  sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
})
