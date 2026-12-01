import DoctorAppointment from '../../models/bookings/DoctorAppointment.js'
import BloodRequest from '../../models/bookings/BloodRequest.js'
import { appointmentOut, bookAppointment, cancelAppointment, slotsFor } from '../../services/doctor.service.js'
import { cancelRequest, createRequest, markCollected, requestOut } from '../../services/blood.service.js'
import { memberDiscount } from '../../services/membership.service.js'
import { ApiError } from '../../utils/ApiError.js'

/* -------------------------------------------- doctor appointments */

/** GET /api/v1/app/doctors/:code/slots?date=YYYY-MM-DD (+ member discount preview) */
export async function slots(req, res) {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(String(req.query.date)) ? String(req.query.date) : null
  if (!date) throw ApiError.validation('Please correct the highlighted fields.', { date: 'Choose a date' })
  const data = await slotsFor(req.params.code, date)
  const discountPercentOf = async (fee) => (fee ? await memberDiscount(req.user._id, 'doctor', fee) : 0)
  res.json({ success: true, data: { ...data, memberDiscount: { clinic: await discountPercentOf(data.doctor.feeClinic), video: await discountPercentOf(data.doctor.feeVideo) } } })
}

export async function book(req, res) {
  res.status(201).json({ success: true, data: appointmentOut(await bookAppointment(req.user._id, req.body)) })
}
export async function list(req, res) {
  const items = await DoctorAppointment.find({ customer: req.user._id }).sort({ startAt: -1 }).limit(50)
  res.json({ success: true, data: items.map((a) => appointmentOut(a)) })
}
export async function getOne(req, res) {
  const a = await DoctorAppointment.findOne({ _id: req.params.id, customer: req.user._id })
  if (!a) throw new ApiError(404, 'Appointment not found')
  res.json({ success: true, data: appointmentOut(a) })
}
export async function cancel(req, res) {
  res.json({ success: true, data: appointmentOut(await cancelAppointment(req.params.id, { by: 'customer', reason: req.body.reason, customerId: req.user._id })) })
}

/* -------------------------------------------- blood requests */

export async function createBlood(req, res) {
  res.status(201).json({ success: true, data: requestOut(await createRequest(req.user._id, req.body)) })
}
export async function listBlood(req, res) {
  const items = await BloodRequest.find({ customer: req.user._id }).sort({ createdAt: -1 }).limit(50)
  res.json({ success: true, data: items.map((r) => requestOut(r)) })
}
export async function getBlood(req, res) {
  const r = await BloodRequest.findOne({ _id: req.params.id, customer: req.user._id })
  if (!r) throw new ApiError(404, 'Request not found')
  res.json({ success: true, data: requestOut(r) })
}
export async function collectedBlood(req, res) {
  res.json({ success: true, data: requestOut(await markCollected(req.params.id, { customerId: req.user._id, by: 'customer' })) })
}
export async function cancelBlood(req, res) {
  res.json({ success: true, data: requestOut(await cancelRequest(req.params.id, { by: 'customer', reason: req.body.reason, customerId: req.user._id })) })
}
