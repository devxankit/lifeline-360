import { z } from 'zod'

const objectId = z.string().regex(/^[a-f\d]{24}$/i)
const code = z.string().trim().min(1).max(40)
const point = z.object({ lat: z.coerce.number().min(-90).max(90), lng: z.coerce.number().min(-180).max(180) })
const SLOTS = z.array(z.enum(['morning', 'afternoon', 'night'])).max(3)

export const createNursingSchema = z.object({
  service: code,
  package: code,
  startAt: z.coerce.date({ error: 'Choose a start date and time' }),
  caretakerId: objectId.optional(),
  patient: z.object({
    name: z.string({ error: 'Enter the patient’s name' }).trim().min(2, 'Enter the patient’s name').max(80),
    age: z.coerce.number().int().min(0).max(120).optional(),
    gender: z.string().trim().max(20).optional(),
    relation: z.string().trim().max(40).optional(),
    condition: z.string().trim().max(200).optional(),
  }),
  notes: z.string().trim().max(1000).optional(),
  address: z.object({
    label: z.string().trim().max(40).default(''),
    line: z.string({ error: 'Enter the address' }).trim().min(5, 'Enter the address').max(300),
    area: z.string().trim().max(100).default(''),
    city: z.string({ error: 'Enter the city' }).trim().min(2, 'Enter the city').max(80),
    pincode: z.string().trim().regex(/^(\d{6})?$/, 'Pincode is 6 digits').default(''),
    location: point.optional(),
  }),
  paymentMethod: z.enum(['cash', 'online']).default('online'),
})

export const rateSchema = z.object({ stars: z.coerce.number().int().min(1, 'Choose 1 to 5 stars').max(5), text: z.string().trim().max(500).optional() })
export const availableSchema = z.object({
  available: z.boolean(),
  // GPS fix sent when going online; saved as the caretaker's base if none is on file.
  location: point.optional(),
})
export const availabilitySchema = z.object({
  schedule: z.object({ sun: SLOTS, mon: SLOTS, tue: SLOTS, wed: SLOTS, thu: SLOTS, fri: SLOTS, sat: SLOTS }).partial().optional(),
  leaveDates: z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).max(120).optional(),
  services: z.array(code).max(30).optional(),
})
export const declineSchema = z.object({ reason: z.string().trim().max(200).default('') })
export const checkInSchema = z.object({ location: point.optional() })
export const shiftSchema = z.object({ taskId: z.string().trim().max(20).optional(), done: z.boolean().optional(), notes: z.string().trim().max(2000).optional() })
export const completeSchema = z.object({ otp: z.string().trim().regex(/^\d{4}$/, 'Enter the 4-digit code'), cashCollected: z.boolean().optional() })
export const moderateSchema = z.object({ hidden: z.boolean(), reason: z.string().trim().max(200).optional() })
