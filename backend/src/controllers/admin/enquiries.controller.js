import Enquiry, { ENQUIRY_KINDS, ENQUIRY_STATUSES } from '../../models/content/Enquiry.js'
import { ApiError } from '../../utils/ApiError.js'
import { escapeRegex, listMeta, parseListQuery } from '../../utils/pagination.js'
import { audit } from '../../services/audit.service.js'

/** GET /api/v1/admin/enquiries?kind&status&search */
export async function list(req, res) {
  const q = parseListQuery(req.query, { allowedSort: ['createdAt', 'updatedAt'] })
  const filter = {}
  if (ENQUIRY_KINDS.includes(req.query.kind)) filter.kind = req.query.kind
  if (ENQUIRY_STATUSES.includes(req.query.status)) filter.status = req.query.status
  if (q.search) {
    const rx = new RegExp(escapeRegex(q.search), 'i')
    filter.$or = [{ name: rx }, { phone: rx }, { email: rx }]
  }
  const [items, total, counts] = await Promise.all([
    Enquiry.find(filter).sort(q.sort).skip(q.skip).limit(q.limit).populate('assignedTo', 'name').lean(),
    Enquiry.countDocuments(filter),
    Enquiry.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
  ])
  res.json({
    success: true,
    data: items.map((e) => ({ ...e, id: e._id })),
    meta: { ...listMeta(q, total), byStatus: Object.fromEntries(counts.map((c) => [c._id, c.count])) },
  })
}

/** PATCH /api/v1/admin/enquiries/:id  { status?, assignedTo?, note? } */
export async function update(req, res) {
  const enquiry = await Enquiry.findById(req.params.id)
  if (!enquiry) throw new ApiError(404, 'Enquiry not found')
  const before = { status: enquiry.status, assignedTo: enquiry.assignedTo }

  if (req.body.status) enquiry.status = req.body.status
  if (req.body.assignedTo !== undefined) enquiry.assignedTo = req.body.assignedTo
  if (req.body.note) enquiry.notes.push({ text: req.body.note, by: req.admin._id, byName: req.admin.name })
  await enquiry.save()
  await enquiry.populate('assignedTo', 'name')

  await audit(req, {
    action: 'enquiry.update',
    entity: 'Enquiry',
    entityId: enquiry._id,
    before,
    after: { status: enquiry.status, assignedTo: enquiry.assignedTo?._id },
    meta: req.body.note ? { note: req.body.note } : undefined,
  })
  res.json({ success: true, data: { ...enquiry.toObject(), id: enquiry._id } })
}
