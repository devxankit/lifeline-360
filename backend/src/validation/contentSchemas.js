import { z } from 'zod'
import { SERVICE_KEYS } from '../config/settingsRegistry.js'
import { ENQUIRY_STATUSES } from '../models/content/Enquiry.js'

const SERVICES = SERVICE_KEYS.map((s) => s.key)
const APPS = ['web', 'user', 'driver', 'partner']
const objectId = z.string().regex(/^[a-f\d]{24}$/i)
/** Empty / missing → no date; anything else must parse as a date. */
const optionalDate = z.preprocess((v) => (v === '' || v === null ? undefined : v), z.coerce.date({ error: 'Enter a valid date' }).optional())

/* ---------------------------------------------------------------- admin */

export const zoneSchema = z.object({
  name: z.string().trim().min(2, 'Enter a zone name').max(80),
  city: z.string().trim().min(2, 'Enter the city').max(80),
  state: z.string().trim().max(80).default(''),
  pincodes: z
    .array(z.string().trim().regex(/^\d{6}$/, 'Pincodes are 6 digits'))
    .max(2000)
    .transform((list) => [...new Set(list)]),
  services: z.array(z.enum(SERVICES)).default([]),
  active: z.boolean().default(true),
  notes: z.string().trim().max(500).default(''),
})

export const bannerSchema = z
  .object({
    title: z.string().trim().min(2, 'Enter a title').max(100),
    subtitle: z.string().trim().max(200).default(''),
    imageUrl: z.string().trim().max(500).default(''),
    apps: z.array(z.enum(APPS)).min(1, 'Choose at least one app'),
    placement: z.string().trim().min(1).max(40).default('home'),
    linkType: z.enum(['none', 'service', 'url']).default('none'),
    linkValue: z.string().trim().max(500).default(''),
    sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
    active: z.boolean().default(true),
    startsAt: optionalDate,
    endsAt: optionalDate,
  })
  .superRefine((b, ctx) => {
    if (b.linkType === 'service' && !SERVICES.includes(b.linkValue)) ctx.addIssue({ code: 'custom', path: ['linkValue'], message: 'Choose a service' })
    if (b.linkType === 'url' && !/^https?:\/\/\S+$/i.test(b.linkValue)) ctx.addIssue({ code: 'custom', path: ['linkValue'], message: 'Enter a full link starting with https://' })
    if (b.startsAt && b.endsAt && b.endsAt <= b.startsAt) ctx.addIssue({ code: 'custom', path: ['endsAt'], message: 'Must be after the start' })
  })

export const faqSchema = z.object({
  audience: z.enum(APPS).default('web'),
  category: z.string().trim().min(1, 'Enter a category key').max(40).regex(/^[a-z0-9-]+$/, 'Lowercase letters, numbers and dashes only'),
  categoryLabel: z.string().trim().min(1, 'Enter the category name').max(60),
  question: z.string().trim().min(5, 'Enter the question').max(300),
  answer: z.string().trim().min(5, 'Enter the answer').max(3000),
  featured: z.boolean().default(false),
  services: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
  sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
  active: z.boolean().default(true),
})

export const legalPageSchema = z.object({
  slug: z.string().trim().toLowerCase().min(2).max(60).regex(/^[a-z0-9-]+$/, 'Lowercase letters, numbers and dashes only'),
  title: z.string().trim().min(2, 'Enter a title').max(120),
  intro: z.string().trim().max(2000).default(''),
  lastUpdated: z.string().trim().max(40).default(''),
  active: z.boolean().default(true),
  sections: z
    .array(
      z.object({
        id: z.string().trim().min(1).max(60),
        title: z.string().trim().min(1, 'Section needs a title').max(160),
        paragraphs: z.array(z.string().trim().min(1).max(4000)).default([]),
        list: z.array(z.string().trim().min(1).max(1000)).default([]),
      })
    )
    .max(50),
})

export const enquiryUpdateSchema = z
  .object({
    status: z.enum(ENQUIRY_STATUSES),
    assignedTo: z.union([objectId, z.literal(''), z.null()]).transform((v) => v || null),
    note: z.string().trim().min(1).max(2000),
  })
  .partial()

/* ------------------------------------------- public website forms (mirror frontend/src/modules/landing-page/schemas.js) */

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const name = z
  .string({ error: 'Please enter your name' })
  .trim()
  .min(2, 'Please enter your name')
  .max(80, 'Name must be 80 characters or fewer')
  .regex(/^[\p{L}\p{M}][\p{L}\p{M}\s'.-]*$/u, 'Name may only contain letters, spaces, apostrophes, hyphens and full stops')
const phone = z
  .string({ error: 'Please enter your mobile number' })
  .trim()
  .refine((v) => /^(?:\+?91|0)?[6-9]\d{9}$/.test(v.replace(/[\s()-]/g, '')), 'Please enter a valid 10-digit Indian mobile number')
  .transform((v) => `+91${v.replace(/[\s()-]/g, '').slice(-10)}`)
const optionalEmail = z
  .string()
  .trim()
  .max(254)
  .refine((v) => v === '' || EMAIL.test(v), 'Please enter a valid email address')
  .default('')
const email = z.string({ error: 'Please enter your email address' }).trim().max(254).refine((v) => EMAIL.test(v), 'Please enter a valid email address')
const spam = { website: z.string().max(200).optional(), formStartedAt: z.coerce.number().optional() }

export const ENQUIRY_SCHEMAS = {
  contact: z.object({
    name,
    phone,
    email: optionalEmail,
    topic: z.enum(['general', 'services', 'membership', 'partners', 'feedback'], { error: 'Please choose a topic' }),
    message: z.string().trim().min(10, 'Please tell us a little more (at least 10 characters)').max(2000),
    ...spam,
  }),
  partner: z.object({
    partnerType: z.string().trim().min(1, 'Please choose what kind of partner you are').max(40),
    name,
    organisation: z.string().trim().max(120).default(''),
    phone,
    email,
    city: z.string().trim().min(2, 'Please enter your city').max(80),
    message: z.string().trim().max(1000).default(''),
    ...spam,
  }),
  ambulance: z.object({
    pickup: z.string().trim().min(5, 'Please enter the pickup address').max(200),
    patientName: name,
    phone,
    note: z.string().trim().max(300).default(''),
    hospitalName: z.string().trim().max(200).default(''),
    hospitalId: z.coerce.string().trim().max(60).default(''),
    ...spam,
  }),
  blood: z.object({
    bloodGroup: z.enum(['A+', 'A−', 'B+', 'B−', 'AB+', 'AB−', 'O+', 'O−', 'A-', 'B-', 'AB-', 'O-'], { error: 'Please choose the blood group' }),
    units: z.enum(['1', '2', '3', '4'], { error: 'Please choose how many units' }),
    patientName: name,
    phone,
    hospitalName: z.string().trim().max(200).default(''),
    hospitalId: z.coerce.string().trim().max(60).default(''),
    ...spam,
  }),
}
