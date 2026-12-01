import { NOTIFICATION_TEMPLATES } from '../../config/notificationTemplates.js'
import { Campaign, Notification, NotificationTemplate } from '../../models/notifications/index.js'
import { invalidateTemplates, previewAudience, sendCampaign } from '../../services/notify.service.js'
import { pushEnabled } from '../../services/pushProvider.js'
import { audit } from '../../services/audit.service.js'
import { ApiError } from '../../utils/ApiError.js'
import { listMeta, parseListQuery } from '../../utils/pagination.js'

/** GET /admin/notification-templates — every template with the admin's edits applied. */
export async function templates(req, res) {
  const edits = new Map((await NotificationTemplate.find().lean()).map((t) => [t.key, t]))
  const sent = await Notification.aggregate([{ $match: { createdAt: { $gte: new Date(Date.now() - 30 * 86400000) } } }, { $group: { _id: '$key', n: { $sum: 1 } } }])
  const counts = new Map(sent.map((s) => [s._id, s.n]))
  res.json({
    success: true,
    data: NOTIFICATION_TEMPLATES.map((t) => {
      const e = edits.get(t.key)
      return { ...t, defaultTitle: t.title, defaultBody: t.body, title: e?.title || t.title, body: e?.body || t.body, active: e?.active ?? true, push: e?.push ?? true, edited: Boolean(e), sent30d: counts.get(t.key) || 0 }
    }),
    meta: { pushEnabled: pushEnabled() },
  })
}

/** PUT /admin/notification-templates/:key */
export async function updateTemplate(req, res) {
  const base = NOTIFICATION_TEMPLATES.find((t) => t.key === req.params.key)
  if (!base) throw new ApiError(404, 'Template not found')
  const before = await NotificationTemplate.findOne({ key: base.key }).lean()
  const t = await NotificationTemplate.findOneAndUpdate({ key: base.key }, { ...req.body, updatedBy: req.admin._id }, { upsert: true, returnDocument: 'after' })
  invalidateTemplates()
  await audit(req, { action: 'notifications.template_update', entity: 'NotificationTemplate', entityId: base.key, before, after: req.body })
  res.json({ success: true, data: t })
}

/** DELETE /admin/notification-templates/:key — back to the built-in text. */
export async function resetTemplate(req, res) {
  await NotificationTemplate.deleteOne({ key: req.params.key })
  invalidateTemplates()
  await audit(req, { action: 'notifications.template_reset', entity: 'NotificationTemplate', entityId: req.params.key })
  res.json({ success: true })
}

export async function campaigns(req, res) {
  const q = parseListQuery(req.query, { allowedSort: ['createdAt'] })
  const [items, total] = await Promise.all([Campaign.find().sort(q.sort).skip(q.skip).limit(q.limit).populate('sentBy', 'name').lean(), Campaign.countDocuments()])
  res.json({ success: true, data: items.map((c) => ({ ...c, id: c._id })), meta: listMeta(q, total) })
}

/** POST /admin/campaigns/preview { audience, city } → how many people it reaches. */
export async function preview(req, res) {
  res.json({ success: true, data: { recipients: await previewAudience(req.body.audience, req.body.city || '') } })
}

/** POST /admin/campaigns — send now. */
export async function send(req, res) {
  const c = await sendCampaign(req.body, req.admin._id)
  await audit(req, { action: 'notifications.broadcast', entity: 'Campaign', entityId: c._id, meta: { audience: c.audience, city: c.city, recipients: c.recipients } })
  res.status(201).json({ success: true, data: { ...c.toObject(), id: c._id } })
}
