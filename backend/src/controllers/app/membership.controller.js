import Membership from '../../models/finance/Membership.js'
import { activeMembership, membershipOut, startMembership } from '../../services/membership.service.js'

/** GET /api/v1/app/membership — the active membership (or null) and past ones. */
export async function mine(req, res) {
  const active = await activeMembership(req.user._id)
  const history = await Membership.find({ customer: req.user._id, status: { $ne: 'pending' } }).sort({ createdAt: -1 }).limit(20)
  res.json({ success: true, data: { active: membershipOut(active), history: history.map(membershipOut) } })
}

/** POST /api/v1/app/membership { plan, members, autoRenew } → pending membership to pay for (service "membership"). */
export async function start(req, res) {
  res.status(201).json({ success: true, data: membershipOut(await startMembership(req.user._id, req.body)) })
}

/** PATCH /api/v1/app/membership/auto-renew { autoRenew } */
export async function autoRenew(req, res) {
  const m = await activeMembership(req.user._id)
  if (!m) return res.status(404).json({ success: false, message: 'No active membership' })
  m.autoRenew = Boolean(req.body.autoRenew)
  await m.save()
  res.json({ success: true, data: membershipOut(m) })
}
