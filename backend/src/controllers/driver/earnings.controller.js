import { LedgerEntry, Payout } from '../../models/finance/index.js'
import { balanceOf } from '../../services/ledger.service.js'

const startOfDay = (d = new Date()) => new Date(d.getFullYear(), d.getMonth(), d.getDate())

/** GET /api/v1/driver/earnings (also used by the Partner app) — balance, today / 7-day totals, ledger, payouts. */
export async function earnings(req, res) {
  const user = req.user._id
  const weekStart = new Date(startOfDay().getTime() - 6 * 86400000)
  const [balance, entries, payouts, week] = await Promise.all([
    balanceOf(user),
    LedgerEntry.find({ user }).sort({ createdAt: -1 }).limit(100).lean(),
    Payout.find({ user }).sort({ createdAt: -1 }).limit(50).lean(),
    LedgerEntry.find({ user, kind: 'earning', createdAt: { $gte: weekStart } }).select('amount createdAt').lean(),
  ])
  const days = Array.from({ length: 7 }, (_, i) => {
    const from = new Date(weekStart.getTime() + i * 86400000)
    const to = new Date(from.getTime() + 86400000)
    return { date: from.toISOString().slice(0, 10), amount: week.filter((e) => e.createdAt >= from && e.createdAt < to).reduce((s, e) => s + e.amount, 0) }
  })
  res.json({
    success: true,
    data: {
      balance,
      pendingPayouts: payouts.filter((p) => p.status === 'pending').reduce((s, p) => s + p.amount, 0),
      today: days[6].amount,
      week: days.reduce((s, d) => s + d.amount, 0),
      days,
      entries: entries.map((e) => ({ id: e._id, kind: e.kind, amount: e.amount, bookingCode: e.bookingCode, gross: e.gross, commission: e.commission, commissionPercent: e.commissionPercent, note: e.note, at: e.createdAt })),
      payouts: payouts.map((p) => ({ id: p._id, amount: p.amount, status: p.status, reference: p.reference, bankLast4: p.bank?.last4, at: p.createdAt, paidAt: p.paidAt })),
    },
  })
}
