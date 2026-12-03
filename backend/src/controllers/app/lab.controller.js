import LabBooking from '../../models/bookings/LabBooking.js'
import { bookingOut, cancelBooking, createBooking, priceTests, slotsFor } from '../../services/lab.service.js'
import { makeFileToken } from '../../utils/signedLink.js'
import { ApiError } from '../../utils/ApiError.js'

/** GET /api/v1/app/lab/slots?date=YYYY-MM-DD&lab=<labId> — `lab` is the test's labId (empty = Lifeline's own tests). */
export async function slots(req, res) {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(String(req.query.date)) ? String(req.query.date) : new Date().toISOString().slice(0, 10)
  const lab = /^[a-f\d]{24}$/i.test(String(req.query.lab || '')) ? String(req.query.lab) : null
  res.json({ success: true, data: await slotsFor(date, lab) })
}

/** POST /api/v1/app/lab/price { items } — totals with the member discount. */
export async function price(req, res) {
  res.json({ success: true, data: await priceTests(req.user._id, req.body.items || []) })
}

export async function create(req, res) {
  res.status(201).json({ success: true, data: bookingOut(await createBooking(req.user._id, req.body)) })
}

export async function list(req, res) {
  const items = await LabBooking.find({ customer: req.user._id }).sort({ createdAt: -1 }).limit(50)
  res.json({ success: true, data: items.map((b) => bookingOut(b)) })
}

export async function getOne(req, res) {
  const b = await LabBooking.findOne({ _id: req.params.id, customer: req.user._id })
  if (!b) throw new ApiError(404, 'Booking not found')
  res.json({ success: true, data: bookingOut(b) })
}

export async function cancel(req, res) {
  res.json({ success: true, data: bookingOut(await cancelBooking(req.params.id, { by: 'customer', reason: req.body.reason, customerId: req.user._id })) })
}

/** GET /api/v1/app/lab/bookings/:id/report-link → a 10-minute link the phone can open in its PDF/image viewer. */
export async function reportLink(req, res) {
  const b = await LabBooking.findOne({ _id: req.params.id, customer: req.user._id }).select('report').lean()
  if (!b?.report?.file) throw new ApiError(404, 'The report isn’t ready yet')
  const token = makeFileToken(String(b.report.file))
  res.json({ success: true, data: { url: `${req.protocol}://${req.get('host')}/api/v1/public/files/${token}`, expiresInSeconds: 600 } })
}
