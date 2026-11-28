import AuditLog from '../../models/system/AuditLog.js'
import { escapeRegex, listMeta, parseListQuery } from '../../utils/pagination.js'

/** GET /api/v1/admin/audit-logs?search&action&actor&from&to&page&limit */
export async function list(req, res) {
  const q = parseListQuery(req.query, { allowedSort: ['createdAt'] })
  const filter = {}
  if (q.search) {
    const rx = new RegExp(escapeRegex(q.search), 'i')
    filter.$or = [{ actorName: rx }, { actorEmail: rx }, { action: rx }, { entityId: rx }]
  }
  if (req.query.action) filter.action = new RegExp(`^${escapeRegex(String(req.query.action))}`)
  if (/^[a-f\d]{24}$/i.test(req.query.actor || '')) filter.actor = req.query.actor
  if (req.query.from || req.query.to) {
    filter.createdAt = {}
    if (req.query.from) filter.createdAt.$gte = new Date(req.query.from)
    if (req.query.to) filter.createdAt.$lte = new Date(req.query.to)
  }

  const [items, total] = await Promise.all([
    AuditLog.find(filter).sort(q.sort).skip(q.skip).limit(q.limit).lean(),
    AuditLog.countDocuments(filter),
  ])
  res.json({ success: true, data: items, meta: listMeta(q, total) })
}
