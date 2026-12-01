import LabBooking, { LAB_ACTIVE } from '../models/bookings/LabBooking.js'
import { LabSlot, LabTest } from '../models/catalog/index.js'
import { getSetting } from './settings.service.js'
import { isPoint } from './geo.js'
import { memberDiscount } from './membership.service.js'
import { emitToOps, emitToUser } from '../sockets/index.js'
import { ApiError } from '../utils/ApiError.js'
import { bookingEvent } from './notify.service.js'

/**
 * Lab bookings (Phase 9): home sample collection in a chosen slot. Each slot
 * takes up to `lab.slotCapacity` bookings a day. The operations team assigns a
 * collection agent, marks the sample collected, and uploads the report, which
 * only the customer (and staff) can open.
 */

export function bookingOut(b, viewer = 'customer') {
  if (viewer === 'admin') return { ...(b.toObject?.() ?? b), id: b._id }
  return {
    id: b._id,
    code: b.code,
    status: b.status,
    items: b.items,
    patient: b.patient,
    slotDate: b.slotDate,
    slotLabel: b.slotLabel,
    address: b.address,
    paymentMethod: b.paymentMethod,
    totals: b.totals,
    agent: b.agent?.name ? { name: b.agent.name, phone: b.agent.phone } : null,
    collectedAt: b.collectedAt,
    hasReport: Boolean(b.report?.file),
    reportNote: b.report?.note || '',
    reportAt: b.report?.uploadedAt,
    payment: b.payment?.status ? { status: b.payment.status, method: b.payment.method, amount: b.payment.amount } : null,
    cancelReason: b.cancelReason,
    timeline: b.timeline,
    createdAt: b.createdAt,
  }
}

async function notify(b) {
  bookingEvent('lab', b)
  emitToUser(String(b.customer?._id ?? b.customer), 'lab:update', bookingOut(b))
  emitToOps('ops:lab', { id: String(b._id), code: b.code, status: b.status })
}

const today = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Slots for a day with how many places are left. */
export async function slotsFor(date) {
  const capacity = Number(await getSetting('lab.slotCapacity')) || 20
  const slots = await LabSlot.find({ active: true }).sort({ sortOrder: 1 }).lean()
  const used = await LabBooking.aggregate([{ $match: { slotDate: date, status: { $ne: 'cancelled' } } }, { $group: { _id: '$slot', n: { $sum: 1 } } }])
  const count = new Map(used.map((u) => [String(u._id), u.n]))
  return slots.map((s) => ({ id: s.code, label: s.label, left: Math.max(0, capacity - (count.get(String(s._id)) || 0)) }))
}

/** Prices the chosen tests (catalogue prices) with the member discount and collection fee. */
export async function priceTests(customerId, codes) {
  const tests = await LabTest.find({ code: { $in: [...new Set(codes)] }, active: true }).lean()
  if (tests.length !== new Set(codes).size) throw ApiError.validation('Please correct the highlighted fields.', { items: 'One of these tests is no longer available' })
  if (tests.some((t) => t.homeCollection === false)) throw ApiError.validation('Please correct the highlighted fields.', { items: `${tests.find((t) => t.homeCollection === false).name} needs a visit to the lab` })
  const items = tests.map((t) => ({ test: t.code, name: t.name, kind: t.kind, price: t.price, mrp: t.mrp, sample: t.sample, preparation: t.preparation }))
  const itemsTotal = items.reduce((s, i) => s + i.price, 0)
  const discount = await memberDiscount(customerId, 'lab', itemsTotal)
  const fee = Number(await getSetting('lab.collectionFee')) || 0
  return { items, totals: { items: itemsTotal, mrp: items.reduce((s, i) => s + (i.mrp || i.price), 0), memberDiscount: discount, collectionFee: fee, total: itemsTotal - discount + fee } }
}

async function newCode() {
  for (let i = 0; i < 10; i++) {
    const code = `LL-L-${Math.floor(10000 + Math.random() * 90000)}`
    if (!(await LabBooking.exists({ code }))) return code
  }
  throw new ApiError(500, 'Could not create a booking code')
}

export async function createBooking(customerId, input) {
  if ((await getSetting('service.lab.enabled')) === false) throw new ApiError(503, 'Lab bookings are paused right now.', { code: 'SERVICE_OFF' })
  if (input.slotDate < today()) throw ApiError.validation('Please correct the highlighted fields.', { slotDate: 'Choose today or a later date' })
  const slot = await LabSlot.findOne({ code: input.slot, active: true }).lean()
  if (!slot) throw ApiError.validation('Please correct the highlighted fields.', { slot: 'Choose a collection slot' })
  const left = (await slotsFor(input.slotDate)).find((s) => s.id === slot.code)?.left ?? 0
  if (left < 1) throw ApiError.validation('Please correct the highlighted fields.', { slot: 'This slot is full — choose another' })
  const { items, totals } = await priceTests(customerId, input.items)
  const b = await LabBooking.create({
    code: await newCode(),
    customer: customerId,
    items,
    patient: input.patient,
    slotDate: input.slotDate,
    slotLabel: slot.label,
    slot: slot._id,
    address: { ...input.address, location: isPoint(input.address.location) ? input.address.location : undefined },
    paymentMethod: input.paymentMethod,
    totals,
    timeline: [{ status: 'booked', by: 'customer' }],
  })
  emitToOps('ops:lab', { id: String(b._id), code: b.code, status: b.status })
  return b
}

export async function cancelBooking(id, { by, reason = '', customerId }) {
  const allowed = by === 'customer' ? ['booked', 'agent_assigned'] : LAB_ACTIVE
  const filter = { _id: id, status: { $in: allowed } }
  if (customerId) filter.customer = customerId
  const b = await LabBooking.findOneAndUpdate(filter, { status: 'cancelled', cancelledBy: by, cancelReason: reason, $push: { timeline: { status: 'cancelled', by, note: reason } } }, { returnDocument: 'after' })
  if (!b) {
    if (!(await LabBooking.exists(customerId ? { _id: id, customer: customerId } : { _id: id }))) throw new ApiError(404, 'Booking not found')
    throw new ApiError(409, by === 'customer' ? 'The sample has been collected — call support to change this booking.' : 'This booking is already closed', { code: 'NOT_CANCELLABLE' })
  }
  await notify(b)
  return b
}

/** Admin steps. Each moves forward only from the expected status. */
const NEXT = {
  assign: { from: ['booked', 'agent_assigned'], to: 'agent_assigned' },
  collected: { from: ['agent_assigned'], to: 'sample_collected' },
  processing: { from: ['sample_collected'], to: 'processing' },
  report: { from: ['sample_collected', 'processing', 'report_ready'], to: 'report_ready' },
}

export async function advance(id, action, extra = {}, note) {
  const step = NEXT[action]
  const b = await LabBooking.findOneAndUpdate(
    { _id: id, status: { $in: step.from } },
    { status: step.to, ...extra, $push: { timeline: { status: step.to, by: 'admin', note } } },
    { returnDocument: 'after' }
  )
  if (!b) {
    if (!(await LabBooking.exists({ _id: id }))) throw new ApiError(404, 'Booking not found')
    throw new ApiError(409, 'This booking is not at that step — refresh', { code: 'STALE' })
  }
  await notify(b)
  return b
}
