import SupportTicket, { TICKET_STATUSES } from '../../models/notifications/SupportTicket.js'
import { audit } from '../../services/audit.service.js'
import { emitToUser } from '../../sockets/index.js'
import { Notification } from '../../models/notifications/index.js'
import { ApiError } from '../../utils/ApiError.js'
import { escapeRegex, listMeta, parseListQuery } from '../../utils/pagination.js'

/** GET /admin/support/tickets?status&app&search — newest activity first; `status=active` = open + waiting. */
export async function list(req, res) {
  const q = parseListQuery(req.query, { allowedSort: ['lastMessageAt', 'createdAt'], defaultSort: '-lastMessageAt' })
  const filter = {}
  if (TICKET_STATUSES.includes(req.query.status)) filter.status = req.query.status
  if (req.query.status === 'active') filter.status = { $in: ['open', 'waiting_customer'] }
  if (['user', 'driver', 'partner', 'bloodbank', 'lab'].includes(req.query.app)) filter.app = req.query.app
  if (q.search) {
    const rx = new RegExp(escapeRegex(q.search), 'i')
    filter.$or = [{ code: rx }, { subject: rx }, { 'booking.code': rx }]
  }
  const [items, total, counts] = await Promise.all([
    SupportTicket.find(filter).sort(q.sort).skip(q.skip).limit(q.limit).populate('user', 'name phone').populate('assignedTo', 'name').lean(),
    SupportTicket.countDocuments(filter),
    SupportTicket.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
  ])
  res.json({ success: true, data: items.map((t) => ({ ...t, id: t._id, messageCount: t.messages.length, lastMessage: t.messages.at(-1)?.text })), meta: { ...listMeta(q, total), byStatus: Object.fromEntries(counts.map((c) => [c._id, c.n])) } })
}

async function load(id) {
  const t = await SupportTicket.findById(id).populate('user', 'name phone role').populate('assignedTo', 'name')
  if (!t) throw new ApiError(404, 'Ticket not found')
  return t
}

export async function getOne(req, res) {
  const t = await load(req.params.id)
  if (t.unreadForStaff) {
    t.unreadForStaff = false
    await t.save()
  }
  res.json({ success: true, data: { ...t.toObject(), id: t._id } })
}

/** POST /admin/support/tickets/:id/reply { message, status? } — default status after a reply: waiting for the customer. */
export async function reply(req, res) {
  const t = await load(req.params.id)
  if (t.status === 'closed') throw new ApiError(409, 'This ticket is closed')
  t.messages.push({ from: 'staff', staff: req.admin._id, staffName: req.admin.name?.split(' ')[0] || 'Lifeline support', text: req.body.message })
  t.status = req.body.status || 'waiting_customer'
  if (t.status === 'resolved') t.resolvedAt = new Date()
  t.lastMessageAt = new Date()
  t.unreadForUser = true
  t.assignedTo ??= req.admin._id
  await t.save()
  // In-app inbox + push so the person sees the answer.
  await Notification.create({ user: t.user._id, app: t.app, key: 'support.reply', service: 'support', title: `Reply on ${t.code}`, body: req.body.message.slice(0, 140), ref: { type: 'support', id: String(t._id) } }).catch(() => {})
  emitToUser(String(t.user._id), 'support:reply', { id: String(t._id), code: t.code })
  await audit(req, { action: 'support.reply', entity: 'SupportTicket', entityId: t._id, meta: { code: t.code, status: t.status } })
  res.json({ success: true, data: { ...(await load(t._id)).toObject(), id: t._id } })
}

/** PATCH /admin/support/tickets/:id { status?, priority?, assignedTo? } */
export async function update(req, res) {
  const t = await load(req.params.id)
  const before = { status: t.status, priority: t.priority, assignedTo: t.assignedTo?._id }
  if (req.body.status) {
    t.status = req.body.status
    if (t.status === 'resolved') t.resolvedAt = new Date()
  }
  if (req.body.priority) t.priority = req.body.priority
  if (req.body.assignedTo !== undefined) t.assignedTo = req.body.assignedTo
  await t.save()
  await audit(req, { action: 'support.update', entity: 'SupportTicket', entityId: t._id, before, after: req.body })
  res.json({ success: true, data: { ...(await load(t._id)).toObject(), id: t._id } })
}
