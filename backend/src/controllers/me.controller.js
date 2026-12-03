import { Notification } from '../models/notifications/index.js'
import SupportTicket from '../models/notifications/SupportTicket.js'
import Device from '../models/auth/Device.js'
import { emitToOps } from '../sockets/index.js'
import { ApiError } from '../utils/ApiError.js'

/** Inbox + support for whoever is signed in, in any app (/api/v1/me, Phase 10). */

const appFilter = (req) => ({ user: req.user._id, app: { $in: [req.clientApp, ''] } })
/** Support tickets belong to one login account (a person's Driver tickets never show in their User app). */
const ticketFilter = (req) => ({ user: req.user._id, account: req.user.role })

/** GET /me/notifications?before=ISO — newest first, 30 at a time, with the unread count. */
export async function notifications(req, res) {
  const filter = appFilter(req)
  const before = req.query.before ? new Date(String(req.query.before)) : null
  const [items, unread] = await Promise.all([
    Notification.find({ ...filter, ...(before && !Number.isNaN(before.getTime()) ? { createdAt: { $lt: before } } : {}) }).sort({ createdAt: -1 }).limit(30).lean(),
    Notification.countDocuments({ ...filter, readAt: null }),
  ])
  res.json({ success: true, data: items.map((n) => ({ id: n._id, title: n.title, body: n.body, service: n.service, ref: n.ref, read: Boolean(n.readAt), createdAt: n.createdAt })), meta: { unread } })
}

/** POST /me/notifications/read { ids? } — no ids = mark everything read. */
export async function markRead(req, res) {
  const ids = Array.isArray(req.body?.ids) ? req.body.ids.filter((x) => /^[a-f\d]{24}$/i.test(x)).slice(0, 200) : null
  await Notification.updateMany({ ...appFilter(req), readAt: null, ...(ids ? { _id: { $in: ids } } : {}) }, { readAt: new Date() })
  res.json({ success: true })
}

/** POST /me/devices — register this phone for push. */
export async function registerDevice(req, res) {
  const { fcmToken, platform, appVersion = '', deviceModel = '' } = req.body
  await Device.findOneAndUpdate({ fcmToken }, { user: req.user._id, app: req.clientApp, platform, appVersion, deviceModel, lastSeenAt: new Date() }, { upsert: true })
  res.json({ success: true })
}

/* -------------------------------------------------------------- support */

const ticketOut = (t) => ({
  id: t._id,
  code: t.code,
  category: t.category,
  subject: t.subject,
  booking: t.booking?.id ? t.booking : null,
  status: t.status,
  messages: t.messages.map((m) => ({ from: m.from, name: m.from === 'staff' ? m.staffName || 'Lifeline support' : undefined, text: m.text, at: m.at })),
  unread: t.unreadForUser,
  rating: t.rating ?? null,
  lastMessageAt: t.lastMessageAt,
  createdAt: t.createdAt,
})

async function newCode() {
  for (let i = 0; i < 10; i++) {
    const code = `LL-T-${Math.floor(10000 + Math.random() * 90000)}`
    if (!(await SupportTicket.exists({ code }))) return code
  }
  throw new ApiError(500, 'Could not create a ticket number')
}

export async function createTicket(req, res) {
  const open = await SupportTicket.countDocuments({ ...ticketFilter(req), status: { $in: ['open', 'waiting_customer'] } })
  if (open >= 10) throw new ApiError(429, 'You have 10 open requests. Please wait for a reply or close one first.', { code: 'TOO_MANY_TICKETS' })
  const t = await SupportTicket.create({
    code: await newCode(),
    user: req.user._id,
    account: req.user.role,
    app: req.clientApp,
    category: req.body.category,
    subject: req.body.subject,
    booking: req.body.booking,
    priority: req.body.category === 'safety' ? 'high' : 'normal',
    messages: [{ from: 'customer', text: req.body.message }],
  })
  emitToOps('ops:ticket', { id: String(t._id), code: t.code, subject: t.subject, priority: t.priority })
  res.status(201).json({ success: true, data: ticketOut(t) })
}

export async function tickets(req, res) {
  const list = await SupportTicket.find(ticketFilter(req)).sort({ lastMessageAt: -1 }).limit(50)
  res.json({ success: true, data: list.map(ticketOut) })
}

async function mine(req) {
  const t = await SupportTicket.findOne({ _id: req.params.id, ...ticketFilter(req) })
  if (!t) throw new ApiError(404, 'Request not found')
  return t
}

export async function ticket(req, res) {
  const t = await mine(req)
  if (t.unreadForUser) {
    t.unreadForUser = false
    await t.save()
  }
  res.json({ success: true, data: ticketOut(t) })
}

/** Replying reopens a resolved ticket; closed ones stay closed. */
export async function reply(req, res) {
  const t = await mine(req)
  if (t.status === 'closed') throw new ApiError(409, 'This request is closed. Start a new one if you still need help.', { code: 'TICKET_CLOSED' })
  t.messages.push({ from: 'customer', text: req.body.message })
  t.status = 'open'
  t.lastMessageAt = new Date()
  t.unreadForStaff = true
  await t.save()
  emitToOps('ops:ticket', { id: String(t._id), code: t.code, subject: t.subject, priority: t.priority })
  res.json({ success: true, data: ticketOut(t) })
}

export async function rate(req, res) {
  const t = await mine(req)
  if (!['resolved', 'closed'].includes(t.status)) throw new ApiError(409, 'You can rate once the request is resolved')
  t.rating = req.body.rating
  await t.save()
  res.json({ success: true, data: ticketOut(t) })
}
