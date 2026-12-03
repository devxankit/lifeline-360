import BloodRequest from '../models/bookings/BloodRequest.js'
import { BloodBank } from '../models/catalog/index.js'
import { getSetting } from './settings.service.js'
import { emitToOps, emitToUser } from '../sockets/index.js'
import { ApiError } from '../utils/ApiError.js'
import { bookingEvent, notify as notifyTemplate } from './notify.service.js'
import { ownerOf } from './bloodbank.service.js'

/** Blood requests (Phase 9). Accepting reserves the units from the bank's stock (Admin → Hospitals & blood banks). */

export function requestOut(r, viewer = 'customer') {
  if (viewer === 'admin') return { ...(r.toObject?.() ?? r), id: r._id }
  return {
    id: r._id,
    code: r.code,
    status: r.status,
    group: r.group,
    component: r.component,
    units: r.units,
    urgency: r.urgency,
    bank: r.bank,
    patient: r.patient,
    hospital: r.hospital,
    reservedUntil: r.reservedUntil,
    // Shown at the bank's counter to collect the reserved units.
    collectCode: r.status === 'accepted' ? r.collectCode : undefined,
    bankNote: r.bankNote || '',
    cancelReason: r.cancelReason,
    timeline: r.timeline,
    createdAt: r.createdAt,
  }
}

async function notify(r) {
  bookingEvent('blood', r)
  emitToUser(String(r.customer), 'blood:update', requestOut(r))
  emitToOps('ops:blood', { id: String(r._id), code: r.code, status: r.status, urgency: r.urgency })
  // The bank's own panel, when the bank is a registered partner.
  const owner = await ownerOf(r.bank?.code).catch(() => null)
  if (owner) emitToUser(String(owner), 'bloodbank:update', { id: String(r._id), code: r.code, status: r.status, urgency: r.urgency })
  return owner
}

const groupLabel = (g) => g.replace('-', '−')

async function newCode() {
  for (let i = 0; i < 10; i++) {
    const code = `LL-B-${Math.floor(10000 + Math.random() * 90000)}`
    if (!(await BloodRequest.exists({ code }))) return code
  }
  throw new ApiError(500, 'Could not create a request code')
}

export async function createRequest(customerId, input) {
  if ((await getSetting('service.blood.enabled')) === false) throw new ApiError(503, 'Blood requests are paused right now.', { code: 'SERVICE_OFF' })
  const bank = await BloodBank.findOne({ code: input.bank, active: true }).lean()
  if (!bank) throw ApiError.validation('Please correct the highlighted fields.', { bank: 'Choose a blood bank' })
  if (bank.accepting === false) throw new ApiError(409, `${bank.name} isn’t taking requests right now. Please choose another blood bank.`, { code: 'BANK_NOT_ACCEPTING' })
  const r = await BloodRequest.create({
    code: await newCode(),
    customer: customerId,
    group: input.group,
    component: input.component,
    units: input.units,
    urgency: input.urgency,
    bank: { code: bank.code, name: bank.name, area: bank.area, city: bank.city, phone: bank.phone, address: bank.address },
    patient: input.patient,
    hospital: input.hospital,
    hasPrescription: input.hasPrescription,
    contactPhone: input.contactPhone,
    timeline: [{ status: 'pending', by: 'customer' }],
  })
  const owner = await notify(r)
  if (owner) {
    notifyTemplate('bloodbank.request', owner, { code: r.code, units: r.units, group: groupLabel(r.group), component: r.component.toLowerCase(), patient: r.patient || 'a patient', urgency: r.urgency }, { ref: { type: 'blood', id: String(r._id) }, dedupeKey: `bloodbank.request:${r._id}` })
  }
  return r
}

/** The bank (its panel) or an admin for it: accept (reserves stock) or decline. */
export async function respond(id, { decision, note, reserveHours }, by = 'admin') {
  const r = await BloodRequest.findOne({ _id: id, status: 'pending' })
  if (!r) throw new ApiError(409, 'Only pending requests can be answered', { code: 'STALE' })
  if (decision === 'accept') {
    // Take the units off the bank's stock, only if enough are left.
    const ok = await BloodBank.findOneAndUpdate({ code: r.bank.code, [`stock.${r.group}`]: { $gte: r.units } }, { $inc: { [`stock.${r.group}`]: -r.units } })
    if (!ok) throw new ApiError(409, `The bank has fewer than ${r.units} units of ${r.group} — update its stock or decline`, { code: 'NO_STOCK' })
    r.status = 'accepted'
    r.reservedUntil = new Date(Date.now() + (reserveHours || 6) * 3600000)
    r.collectCode = String(Math.floor(1000 + Math.random() * 9000))
  } else {
    r.status = 'declined'
  }
  r.bankNote = note || ''
  r.timeline.push({ status: r.status, by, note })
  await r.save()
  await notify(r)
  return r
}

/** Customer (or admin) after picking the units up. */
export async function markCollected(id, { customerId, by }) {
  const r = await BloodRequest.findOneAndUpdate(
    { _id: id, status: 'accepted', ...(customerId ? { customer: customerId } : {}) },
    { status: 'collected', $push: { timeline: { status: 'collected', by } } },
    { returnDocument: 'after' }
  )
  if (!r) throw new ApiError(409, 'Only reserved requests can be marked collected', { code: 'STALE' })
  await notify(r)
  return r
}

/** Cancelling an accepted request puts the reserved units back in stock. */
export async function cancelRequest(id, { by, reason = '', customerId }) {
  const r = await BloodRequest.findOne({ _id: id, ...(customerId ? { customer: customerId } : {}) })
  if (!r) throw new ApiError(404, 'Request not found')
  if (!['pending', 'accepted'].includes(r.status)) throw new ApiError(409, 'This request is already closed', { code: 'NOT_CANCELLABLE' })
  const wasAccepted = r.status === 'accepted'
  if (wasAccepted) await BloodBank.updateOne({ code: r.bank.code }, { $inc: { [`stock.${r.group}`]: r.units } })
  r.status = 'cancelled'
  r.cancelledBy = by
  r.cancelReason = reason
  r.timeline.push({ status: 'cancelled', by, note: reason })
  await r.save()
  const owner = await notify(r)
  if (owner && by === 'customer') {
    notifyTemplate('bloodbank.cancelled', owner, { code: r.code, units: r.units, group: groupLabel(r.group), returned: wasAccepted ? ' The reserved units are back in your stock.' : '' }, { ref: { type: 'blood', id: String(r._id) }, dedupeKey: `bloodbank.cancelled:${r._id}` })
  }
  return r
}
