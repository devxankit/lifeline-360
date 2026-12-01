import NursingBooking from '../../models/bookings/NursingBooking.js'
import { bookingOut, cancelBooking, createBooking, listCaretakers, rateBooking, retryBooking } from '../../services/nursing.service.js'
import { ApiError } from '../../utils/ApiError.js'

/** GET /api/v1/app/nursing/caretakers?service=n1 — verified caretakers offering this service. */
export async function caretakers(req, res) {
  res.json({ success: true, data: await listCaretakers(String(req.query.service || '')) })
}

export async function create(req, res) {
  const b = await createBooking(req.user._id, req.body)
  res.status(201).json({ success: true, data: bookingOut(b, 'customer') })
}

export async function list(req, res) {
  const items = await NursingBooking.find({ customer: req.user._id }).sort({ createdAt: -1 }).limit(50)
  res.json({ success: true, data: items.map((b) => bookingOut(b, 'customer')) })
}

export async function getOne(req, res) {
  const b = await NursingBooking.findOne({ _id: req.params.id, customer: req.user._id })
  if (!b) throw new ApiError(404, 'Booking not found')
  res.json({ success: true, data: bookingOut(b, 'customer') })
}

export async function cancel(req, res) {
  const b = await cancelBooking(req.params.id, { by: 'customer', reason: req.body.reason, customerId: req.user._id })
  res.json({ success: true, data: bookingOut(b, 'customer') })
}

export async function retry(req, res) {
  const b = await retryBooking(req.params.id, { customer: req.user._id })
  res.json({ success: true, data: bookingOut(b, 'customer') })
}

export async function rate(req, res) {
  const b = await rateBooking(req.user._id, req.params.id, req.body)
  res.json({ success: true, data: bookingOut(b, 'customer') })
}
