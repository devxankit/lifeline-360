import { Payment } from '../../models/finance/index.js'
import { confirmPayment, paymentsMode, quote, startPayment } from '../../services/payments.service.js'

/** POST /api/v1/app/payments/quote  { service, bookingId, couponCode? } — amount after any coupon. */
export async function getQuote(req, res) {
  const q = await quote({ customerId: req.user._id, ...req.body })
  res.json({ success: true, data: { bookingCode: q.bookingCode, gross: q.gross, discount: q.discount, amount: q.amount, couponCode: q.couponCode, provider: paymentsMode() } })
}

/** POST /api/v1/app/payments/start — creates the gateway order; the app then opens checkout. */
export async function start(req, res) {
  const data = await startPayment({ customerId: req.user._id, ...req.body })
  res.status(201).json({ success: true, data })
}

/** POST /api/v1/app/payments/:id/confirm  { providerPaymentId, signature } — after checkout succeeds. */
export async function confirm(req, res) {
  const p = await confirmPayment({ customerId: req.user._id, paymentId: req.params.id, ...req.body })
  res.json({ success: true, data: { id: p._id, status: p.status, amount: p.amount, refundedAmount: p.refundedAmount, method: p.method, paidAt: p.paidAt } })
}

/** GET /api/v1/app/payments — the customer's payment history. */
export async function list(req, res) {
  const items = await Payment.find({ customer: req.user._id, status: { $ne: 'created' } }).sort({ createdAt: -1 }).limit(100).lean()
  res.json({
    success: true,
    data: items.map((p) => ({ id: p._id, service: p.service, bookingCode: p.bookingCode, method: p.method, status: p.status, amount: p.amount, discount: p.discount, refundedAmount: p.refundedAmount, paidAt: p.paidAt })),
  })
}
