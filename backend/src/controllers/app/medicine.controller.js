import MedicineOrder from '../../models/bookings/MedicineOrder.js'
import { availabilityNear, cancelOrder, createOrder, noVendorMessage, orderOut, priceCart, respondToQuote, retryOrder } from '../../services/medicine.service.js'
import { sendPrivateFile, storePrivateFile } from '../../services/partner.service.js'
import { ApiError } from '../../utils/ApiError.js'

/** POST /api/v1/app/medicine/prescriptions (multipart `file`) → { fileId }. Private: only you, the pharmacy on your order and admins can open it. */
export async function uploadPrescription(req, res) {
  const file = await storePrivateFile(req.file, req.user._id, 'prescription')
  res.status(201).json({ success: true, data: { fileId: file._id } })
}

/** POST /api/v1/app/medicine/cart — prices + delivery fee for a cart before ordering. */
export async function priceCartPreview(req, res) {
  const { items, totals, needsPrescription } = await priceCart(req.body.items)
  res.json({ success: true, data: { items, totals, needsPrescription } })
}

/**
 * POST /api/v1/app/medicine/availability  { address: { location?, city, pincode }, items? }
 * Which medicines a partner pharmacy can deliver to this address right now
 * (codes only, never stock counts), so the app can mark the rest unavailable.
 */
export async function availability(req, res) {
  const { address, items } = req.body
  const r = await availabilityNear(address, items)
  res.json({ success: true, data: { stores: r.stores, available: r.available, reason: r.reason, message: r.reason ? noVendorMessage(r.reason) : '' } })
}

/** POST /api/v1/app/medicine/orders */
export async function create(req, res) {
  const o = await createOrder(req.user._id, req.body)
  res.status(201).json({ success: true, data: orderOut(o, 'customer') })
}

export async function list(req, res) {
  const items = await MedicineOrder.find({ customer: req.user._id }).sort({ createdAt: -1 }).limit(50)
  res.json({ success: true, data: items.map((o) => orderOut(o, 'customer')) })
}

export async function getOne(req, res) {
  const o = await MedicineOrder.findOne({ _id: req.params.id, customer: req.user._id })
  if (!o) throw new ApiError(404, 'Order not found')
  res.json({ success: true, data: orderOut(o, 'customer') })
}

/** POST /api/v1/app/medicine/orders/:id/quote  { accept } — approve or decline the pharmacy's changes. */
export async function quote(req, res) {
  const o = await respondToQuote(req.user._id, req.params.id, req.body.accept)
  res.json({ success: true, data: orderOut(o, 'customer') })
}

export async function cancel(req, res) {
  const o = await cancelOrder(req.params.id, { by: 'customer', reason: req.body.reason, customerId: req.user._id })
  res.json({ success: true, data: orderOut(o, 'customer') })
}

export async function retry(req, res) {
  const o = await retryOrder(req.params.id, { customer: req.user._id })
  res.json({ success: true, data: orderOut(o, 'customer') })
}

/** GET /api/v1/app/medicine/orders/:id/prescription */
export async function prescription(req, res) {
  const o = await MedicineOrder.findOne({ _id: req.params.id, customer: req.user._id }).select('prescription').lean()
  if (!o?.prescription?.file) throw new ApiError(404, 'No prescription on this order')
  await sendPrivateFile(res, o.prescription.file)
}
