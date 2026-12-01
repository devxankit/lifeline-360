import mongoose from 'mongoose'
import { notify } from '../../services/notify.service.js'
import { CommissionRule, Coupon, CouponRedemption, LedgerEntry, Payment, Payout } from '../../models/finance/index.js'
import { Partner } from '../../models/partners/index.js'
import User from '../../models/auth/User.js'
import { balanceOf, balancesByUser } from '../../services/ledger.service.js'
import { paymentsMode, refundPayment } from '../../services/payments.service.js'
import { audit } from '../../services/audit.service.js'
import { emitToUser } from '../../sockets/index.js'
import { ApiError } from '../../utils/ApiError.js'
import { escapeRegex, listMeta, parseListQuery } from '../../utils/pagination.js'
import { crudController } from './crud.factory.js'

/* ------------------------------------------------------------ commission */

export const commissionRules = crudController({
  Model: CommissionRule,
  entity: 'Commission rule',
  action: 'pricing.commission',
  filterFields: ['service', 'active'],
  sortFields: ['service', 'createdAt'],
  defaultSort: 'service',
})

/** GET /admin/commission-rules — with partner names for overrides. */
export async function listCommissionRules(req, res) {
  const rules = await CommissionRule.find().sort({ service: 1, partner: 1 }).populate('partner', 'name phone').lean()
  res.json({ success: true, data: rules.map((r) => ({ ...r, id: r._id })) })
}

/* ------------------------------------------------------------ payments */

/** GET /admin/payments?status&method&service&search&from&to — plus totals for the filter. */
export async function listPayments(req, res) {
  const q = parseListQuery(req.query, { allowedSort: ['createdAt', 'amount'] })
  const filter = { status: { $ne: 'created' } }
  for (const f of ['status', 'method', 'service']) if (req.query[f]) filter[f] = String(req.query[f])
  if (req.query.from || req.query.to) {
    filter.createdAt = {}
    if (req.query.from) filter.createdAt.$gte = new Date(req.query.from)
    if (req.query.to) filter.createdAt.$lte = new Date(req.query.to)
  }
  if (q.search) {
    const rx = new RegExp(escapeRegex(q.search), 'i')
    const users = await User.find({ $or: [{ phone: rx }, { name: rx }] }).select('_id').limit(50).lean()
    filter.$or = [{ bookingCode: rx }, { providerPaymentId: rx }, { couponCode: rx }, { customer: { $in: users.map((u) => u._id) } }]
  }
  const [items, total, sums] = await Promise.all([
    Payment.find(filter).sort(q.sort).skip(q.skip).limit(q.limit).populate('customer', 'name phone').lean(),
    Payment.countDocuments(filter),
    Payment.aggregate([{ $match: filter }, { $group: { _id: '$method', amount: { $sum: '$amount' }, refunded: { $sum: '$refundedAmount' }, discount: { $sum: '$discount' }, count: { $sum: 1 } } }]),
  ])
  res.json({
    success: true,
    data: items.map((p) => ({ ...p, id: p._id })),
    meta: { ...listMeta(q, total), totals: Object.fromEntries(sums.map((s) => [s._id, s])), provider: paymentsMode() },
  })
}

/** POST /admin/payments/:id/refund  { amount?, reason } */
export async function refund(req, res) {
  const p = await refundPayment(req.params.id, { ...req.body, adminId: req.admin._id })
  await audit(req, { action: 'payments.refund', entity: 'Payment', entityId: p._id, meta: { amount: req.body.amount ?? 'full', reason: req.body.reason, bookingCode: p.bookingCode } })
  res.json({ success: true, data: { ...p.toObject(), id: p._id } })
}

/* ------------------------------------------------------------ partner balances */

async function partnerInfo(userIds) {
  const [users, partners] = await Promise.all([
    User.find({ _id: { $in: userIds } }).select('name phone').lean(),
    Partner.find({ user: { $in: userIds } }).select('user role displayName bank status').lean(),
  ])
  const u = new Map(users.map((x) => [String(x._id), x]))
  const p = new Map(partners.map((x) => [String(x.user), x]))
  return (id) => ({ name: p.get(String(id))?.displayName || u.get(String(id))?.name, phone: u.get(String(id))?.phone, bank: p.get(String(id))?.bank, status: p.get(String(id))?.status })
}

/** GET /admin/balances?role — what each partner is owed (or owes). */
export async function balances(req, res) {
  const match = req.query.role ? { role: String(req.query.role) } : {}
  const rows = await balancesByUser(match)
  const pending = await Payout.aggregate([{ $match: { status: 'pending' } }, { $group: { _id: '$user', amount: { $sum: '$amount' } } }])
  const pend = new Map(pending.map((x) => [String(x._id), x.amount]))
  const info = await partnerInfo(rows.map((r) => r._id))
  res.json({ success: true, data: rows.map((r) => ({ user: r._id, role: r.role, ...info(r._id), balance: r.balance, earned: r.earned, paidOut: r.paidOut, cash: r.cash, pendingPayout: pend.get(String(r._id)) || 0, lastAt: r.lastAt })) })
}

/** GET /admin/balances/:userId — one partner's ledger. */
export async function ledger(req, res) {
  const user = req.params.userId
  const [entries, balance, info] = await Promise.all([
    LedgerEntry.find({ user }).sort({ createdAt: -1 }).limit(200).lean(),
    balanceOf(user),
    partnerInfo([user]),
  ])
  res.json({ success: true, data: { user, ...info(user), balance, entries: entries.map((e) => ({ ...e, id: e._id })) } })
}

/** POST /admin/balances/:userId/adjust  { amount, note } — manual correction, always audited. */
export async function adjust(req, res) {
  const user = req.params.userId
  const sample = await LedgerEntry.findOne({ user }).select('role').lean()
  const partner = sample ? null : await Partner.findOne({ user }).select('role').lean()
  const role = sample?.role ?? partner?.role
  if (!role) throw new ApiError(404, 'Partner not found')
  const entry = await LedgerEntry.create({ user, role, kind: 'adjustment', amount: req.body.amount, note: req.body.note, createdBy: req.admin._id })
  await audit(req, { action: 'payments.adjustment', entity: 'LedgerEntry', entityId: entry._id, meta: { user, amount: req.body.amount, note: req.body.note } })
  res.status(201).json({ success: true, data: { ...entry.toObject(), id: entry._id, balance: await balanceOf(user) } })
}

/* ------------------------------------------------------------ payouts */

/** GET /admin/payouts?status&user */
export async function listPayouts(req, res) {
  const q = parseListQuery(req.query, { allowedSort: ['createdAt', 'amount'] })
  const filter = {}
  if (req.query.status) filter.status = String(req.query.status)
  if (/^[a-f\d]{24}$/i.test(req.query.user || '')) filter.user = req.query.user
  const [items, total] = await Promise.all([Payout.find(filter).sort(q.sort).skip(q.skip).limit(q.limit).lean(), Payout.countDocuments(filter)])
  const info = await partnerInfo(items.map((p) => p.user))
  res.json({ success: true, data: items.map((p) => ({ ...p, id: p._id, ...info(p.user), bank: p.bank })), meta: listMeta(q, total) })
}

/** POST /admin/payouts  { user, amount, note } — can't exceed what's owed minus payouts already pending. */
export async function createPayout(req, res) {
  const { user, amount, note } = req.body
  const partner = await Partner.findOne({ user }).select('role bank').lean()
  if (!partner) throw new ApiError(404, 'Partner not found')
  if (!partner.bank?.last4) throw ApiError.validation('Please correct the highlighted fields.', { user: 'This partner hasn’t added a bank account yet' })
  const [balance, pendingRows] = await Promise.all([
    balanceOf(user),
    Payout.aggregate([{ $match: { user: new mongoose.Types.ObjectId(String(user)), status: 'pending' } }, { $group: { _id: null, sum: { $sum: '$amount' } } }]),
  ])
  const available = balance - (pendingRows[0]?.sum || 0)
  if (amount > available) throw ApiError.validation('Please correct the highlighted fields.', { amount: `At most ₹${Math.max(0, available)} is available to pay out` })
  const payout = await Payout.create({ user, role: partner.role, amount, note, bank: { holder: partner.bank.holder, bankName: partner.bank.bankName, ifsc: partner.bank.ifsc, last4: partner.bank.last4 }, createdBy: req.admin._id })
  await audit(req, { action: 'payments.payout_create', entity: 'Payout', entityId: payout._id, meta: { user, amount } })
  res.status(201).json({ success: true, data: { ...payout.toObject(), id: payout._id } })
}

/** POST /admin/payouts/:id/paid  { reference } — money sent: write it to the ledger. */
export async function markPayoutPaid(req, res) {
  const payout = await Payout.findOneAndUpdate({ _id: req.params.id, status: 'pending' }, { status: 'paid', reference: req.body.reference, paidAt: new Date() }, { returnDocument: 'after' })
  if (!payout) throw new ApiError(409, 'Only pending payouts can be marked paid', { code: 'NOT_PENDING' })
  await LedgerEntry.create({ user: payout.user, role: payout.role, kind: 'payout', amount: -payout.amount, payout: payout._id, note: `Bank transfer ${req.body.reference}`, createdBy: req.admin._id })
  await audit(req, { action: 'payments.payout_paid', entity: 'Payout', entityId: payout._id, meta: { amount: payout.amount, reference: req.body.reference } })
  emitToUser(String(payout.user), 'payout:paid', { amount: payout.amount, reference: payout.reference })
  notify('partner.payout', payout.user, { amount: `₹${payout.amount.toLocaleString('en-IN')}`, reference: payout.reference }, { ref: { type: 'payout', id: String(payout._id) }, dedupeKey: `partner.payout:${payout._id}` })
  res.json({ success: true, data: { ...payout.toObject(), id: payout._id } })
}

/** POST /admin/payouts/:id/cancel */
export async function cancelPayout(req, res) {
  const payout = await Payout.findOneAndUpdate({ _id: req.params.id, status: 'pending' }, { status: 'cancelled' }, { returnDocument: 'after' })
  if (!payout) throw new ApiError(409, 'Only pending payouts can be cancelled', { code: 'NOT_PENDING' })
  await audit(req, { action: 'payments.payout_cancel', entity: 'Payout', entityId: payout._id })
  res.json({ success: true, data: { ...payout.toObject(), id: payout._id } })
}

/* ------------------------------------------------------------ coupons */

export const coupons = crudController({
  Model: Coupon,
  entity: 'Coupon',
  action: 'offers.coupon',
  searchFields: ['code', 'description'],
  filterFields: ['active', 'type'],
  sortFields: ['createdAt', 'code', 'usedCount'],
})

/** GET /admin/coupons/:id/redemptions */
export async function redemptions(req, res) {
  const items = await CouponRedemption.find({ coupon: req.params.id }).sort({ createdAt: -1 }).limit(200).populate('customer', 'name phone').lean()
  res.json({ success: true, data: items.map((r) => ({ ...r, id: r._id })) })
}
