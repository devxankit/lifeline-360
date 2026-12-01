import NursingBooking from '../../models/bookings/NursingBooking.js'
import { Partner } from '../../models/partners/index.js'
import { acceptBooking, bookingOut, checkIn, completeBooking, declineBooking, ratingsFor, setAvailable, startTravel, updateShift } from '../../services/nursing.service.js'
import { ApiError } from '../../utils/ApiError.js'

async function caretaker(req, { approved = true } = {}) {
  if (!req.user.roles.includes('caretaker')) throw new ApiError(403, 'Caretakers only', { code: 'NOT_CARETAKER' })
  const p = await Partner.findOne({ user: req.user._id, role: 'caretaker' })
  if (!p) throw new ApiError(403, 'Finish signing up first', { code: 'NOT_CARETAKER' })
  if (approved && p.status !== 'approved') throw new ApiError(403, 'Your account must be verified first', { code: 'NOT_APPROVED' })
  return p
}
const view = async (b) => bookingOut(await b.populate('customer', 'name'), 'caretaker')

/** GET /api/v1/partner/caretaker/state — switch, schedule, leave, services and rating. */
export async function state(req, res) {
  const p = await caretaker(req, { approved: false })
  const r = (await ratingsFor([req.user._id])).get(String(req.user._id))
  res.json({
    success: true,
    data: { available: p.available, schedule: p.availability?.schedule || {}, leaveDates: p.availability?.leaveDates || [], services: p.details?.services || [], rating: r?.rating ?? null, reviews: r?.reviews ?? 0 },
  })
}

export async function setAvailableCtl(req, res) {
  await caretaker(req)
  const p = await setAvailable(req.user._id, req.body.available)
  res.json({ success: true, data: { available: p.available } })
}

/** PUT /api/v1/partner/caretaker/availability { schedule?, leaveDates?, services? } */
export async function setAvailability(req, res) {
  const p = await caretaker(req, { approved: false })
  if (req.body.schedule) p.availability.schedule = { ...(p.availability?.schedule || {}), ...req.body.schedule }
  if (req.body.leaveDates) p.availability.leaveDates = [...new Set(req.body.leaveDates)].sort()
  if (req.body.services) p.details = { ...p.details, services: req.body.services }
  p.markModified('availability')
  p.markModified('details')
  await p.save()
  res.json({ success: true, data: { schedule: p.availability.schedule, leaveDates: p.availability.leaveDates, services: p.details.services } })
}

/** GET /api/v1/partner/caretaker/bookings — waiting requests, upcoming and past shifts. */
export async function bookings(req, res) {
  await caretaker(req)
  const me = req.user._id
  const list = await NursingBooking.find({ $or: [{ status: 'requested', 'offer.caretaker': me }, { caretaker: me }] })
    .sort({ startAt: -1 })
    .limit(100)
    .populate('customer', 'name')
  res.json({ success: true, data: list.map((b) => bookingOut(b, 'caretaker')) })
}

const act = (fn) => async (req, res) => {
  await caretaker(req)
  const b = await fn(req)
  res.json({ success: true, data: b ? await view(b) : undefined })
}
export const accept = act((req) => acceptBooking(req.user._id, req.params.id))
export const decline = act(async (req) => (await declineBooking(req.user._id, req.params.id, req.body.reason), null))
export const travel = act((req) => startTravel(req.user._id, req.params.id))
export const checkInCtl = act((req) => checkIn(req.user._id, req.params.id, req.body))
export const shift = act((req) => updateShift(req.user._id, req.params.id, req.body))
export const complete = act((req) => completeBooking(req.user._id, req.params.id, req.body))
