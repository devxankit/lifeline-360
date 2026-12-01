import { z } from 'zod'

const code = z.string().trim().min(1).max(40)
const point = z.object({ lat: z.coerce.number().min(-90).max(90), lng: z.coerce.number().min(-180).max(180) })
const patient = z.object({
  name: z.string({ error: 'Enter the patient’s name' }).trim().min(2, 'Enter the patient’s name').max(80),
  age: z.coerce.number().int().min(0).max(120).optional(),
  gender: z.string().trim().max(20).optional(),
  relation: z.string().trim().max(40).optional(),
})
export const address = z.object({
  label: z.string().trim().max(40).default(''),
  line: z.string({ error: 'Enter the address' }).trim().min(5, 'Enter the address').max(300),
  area: z.string().trim().max(100).default(''),
  city: z.string({ error: 'Enter the city' }).trim().min(2, 'Enter the city').max(80),
  pincode: z.string().trim().regex(/^(\d{6})?$/, 'Pincode is 6 digits').default(''),
  location: point.optional(),
})

export const createLabSchema = z.object({
  items: z.array(code).min(1, 'Add at least one test').max(30),
  slotDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a date'),
  slot: code,
  patient,
  address,
  paymentMethod: z.enum(['online', 'cash']).default('online'),
})
export const assignAgentSchema = z.object({
  name: z.string({ error: 'Enter the agent’s name' }).trim().min(2, 'Enter the agent’s name').max(80),
  phone: z.string().trim().regex(/^(\+91)?[6-9]\d{9}$/, 'Enter a 10-digit mobile number'),
})
export const reportNoteSchema = z.object({ note: z.string().trim().max(300).optional() })
export const cashSchema = z.object({})

export const startMembershipSchema = z.object({
  plan: code,
  members: z.array(z.object({ name: z.string().trim().min(2).max(80), relation: z.string().trim().max(40).default(''), age: z.coerce.number().int().min(0).max(120).optional() })).max(19).default([]),
  autoRenew: z.boolean().default(false),
})

const GROUPS = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-']
const COMPONENTS = ['Whole blood', 'Red cells (PRBC)', 'Platelets', 'Plasma (FFP)']

export const bookDoctorSchema = z.object({
  doctor: code,
  mode: z.enum(['clinic', 'video']),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a date'),
  time: z.string().regex(/^\d{2}:\d{2}$/, 'Choose a time'),
  patient: patient.extend({ symptoms: z.string().trim().max(300).optional() }),
  paymentMethod: z.enum(['online', 'cash']).default('online'),
})
export const closeAppointmentSchema = z.object({ outcome: z.enum(['completed', 'no_show']), notes: z.string().trim().max(1000).optional() })

export const bloodRequestSchema = z.object({
  bank: code,
  group: z.enum(GROUPS, { error: 'Choose a blood group' }),
  component: z.enum(COMPONENTS, { error: 'Choose a component' }),
  units: z.coerce.number().int().min(1, 'At least 1 unit').max(10, 'At most 10 units'),
  urgency: z.enum(['Critical', 'Urgent', 'Planned']).default('Urgent'),
  patient: z.string({ error: 'Enter the patient’s name' }).trim().min(2, 'Enter the patient’s name').max(80),
  hospital: z.string({ error: 'Enter the hospital' }).trim().min(2, 'Enter the hospital').max(160),
  hasPrescription: z.boolean().default(false),
  contactPhone: z.string().trim().regex(/^(\+91)?[6-9]\d{9}$/, 'Enter a 10-digit mobile number'),
})
export const bloodRespondSchema = z.object({ decision: z.enum(['accept', 'decline']), note: z.string().trim().max(300).optional(), reserveHours: z.coerce.number().int().min(1).max(72).optional() })
