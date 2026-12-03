import { z } from 'zod'

/** Laboratory panel (/api/v1/lab) request bodies. */

const money = z.coerce.number({ error: 'Enter an amount' }).int('Use whole rupees').min(0, 'Cannot be negative').max(1_000_000)
const text = (max = 120) => z.string().trim().max(max).default('')

export const labTestSchema = z
  .object({
    name: z.string({ error: 'Enter the test name' }).trim().min(2, 'Enter the test name').max(160),
    kind: z.enum(['test', 'package']).default('test'),
    category: text(40),
    price: money,
    mrp: money,
    testsCount: z.coerce.number().int().min(1).max(500).default(1),
    turnaround: text(80),
    sample: text(80),
    preparation: text(120),
    includes: z.array(z.string().trim().min(1).max(160)).max(100).default([]),
    homeCollection: z.boolean().default(true),
    active: z.boolean().default(true),
  })
  .superRefine((v, ctx) => {
    if (v.mrp < 1) ctx.addIssue({ code: 'custom', path: ['mrp'], message: 'Enter the MRP' })
    if (v.price < 1) ctx.addIssue({ code: 'custom', path: ['price'], message: 'Enter your price' })
    if (v.price > v.mrp) ctx.addIssue({ code: 'custom', path: ['price'], message: 'Price cannot be more than MRP' })
    if (v.kind === 'package' && v.includes.length < 2) ctx.addIssue({ code: 'custom', path: ['includes'], message: 'A package includes at least 2 tests' })
  })

export const labTestPatchSchema = z.object({ active: z.boolean() })

export const collectorSchema = z.object({
  name: z.string({ error: 'Enter the name' }).trim().min(2, 'Enter the name').max(80),
  phone: z
    .string({ error: 'Enter a mobile number' })
    .trim()
    .transform((v) => v.replace(/[\s-]/g, ''))
    .refine((v) => /^(\+91)?[6-9]\d{9}$/.test(v), 'Enter a 10-digit mobile number')
    .transform((v) => v.slice(-10)),
  active: z.boolean().default(true),
})

export const assignCollectorSchema = z.object({ collectorId: z.string({ error: 'Choose a collector' }).trim().min(1, 'Choose a collector').max(40) })
export const rescheduleSchema = z.object({
  slotDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a date'),
  slot: z.string({ error: 'Choose a slot' }).trim().min(1, 'Choose a slot').max(40),
})
export const labCancelSchema = z.object({ reason: z.string({ error: 'Tell the customer why' }).trim().min(3, 'Tell the customer why').max(300) })
