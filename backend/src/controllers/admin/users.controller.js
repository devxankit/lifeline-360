import User, { APP_ROLES } from '../../models/auth/User.js'
import { ApiError } from '../../utils/ApiError.js'
import { escapeRegex, listMeta, parseListQuery } from '../../utils/pagination.js'
import { audit } from '../../services/audit.service.js'
import { revokeAllFor } from '../../services/token.service.js'

/** GET /api/v1/admin/users?search&role&status — all app accounts (customers, drivers, partners). */
export async function list(req, res) {
  const q = parseListQuery(req.query, { allowedSort: ['createdAt', 'name', 'lastLoginAt'] })
  const filter = { status: { $ne: 'deleted' } }
  if (q.search) {
    const rx = new RegExp(escapeRegex(q.search), 'i')
    filter.$or = [{ name: rx }, { phone: rx }, { email: rx }]
  }
  if (APP_ROLES.includes(req.query.role)) filter.roles = req.query.role
  if (['active', 'blocked'].includes(req.query.status)) filter.status = req.query.status

  const [items, total] = await Promise.all([
    User.find(filter).sort(q.sort).skip(q.skip).limit(q.limit),
    User.countDocuments(filter),
  ])
  res.json({ success: true, data: items.map((u) => ({ ...u.toPublic(), lastLoginAt: u.lastLoginAt })), meta: listMeta(q, total) })
}

/** GET /api/v1/admin/users/:id */
export async function getOne(req, res) {
  const user = await User.findById(req.params.id)
  if (!user) throw new ApiError(404, 'User not found')
  res.json({ success: true, data: { ...user.toPublic(), lastLoginAt: user.lastLoginAt, blockedReason: user.blockedReason } })
}

/** PATCH /api/v1/admin/users/:id/status  { status: 'active'|'blocked', reason } */
export async function setStatus(req, res) {
  const { status, reason = '' } = req.body
  if (!['active', 'blocked'].includes(status)) throw ApiError.validation('Invalid status', { status: 'Choose active or blocked' })
  const user = await User.findById(req.params.id)
  if (!user || user.status === 'deleted') throw new ApiError(404, 'User not found')

  const before = user.toPublic()
  user.status = status
  user.blockedReason = status === 'blocked' ? String(reason).slice(0, 300) : ''
  await user.save()
  if (status === 'blocked') await revokeAllFor('user', user._id)

  await audit(req, { action: status === 'blocked' ? 'user.block' : 'user.unblock', entity: 'User', entityId: user._id, before, after: user.toPublic(), meta: { reason } })
  res.json({ success: true, data: user.toPublic() })
}
