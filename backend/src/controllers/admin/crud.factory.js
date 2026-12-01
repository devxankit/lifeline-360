import { ApiError } from '../../utils/ApiError.js'
import { escapeRegex, listMeta, parseListQuery } from '../../utils/pagination.js'
import { audit } from '../../services/audit.service.js'

/**
 * Standard admin list/get/create/update/delete for a Mongoose model, with
 * search, filters, paging and audit logging. Used by the content sections
 * (zones, banners, FAQs, legal pages); bespoke logic stays in its own controller.
 *
 * @param {object} opts
 * @param {import('mongoose').Model} opts.Model
 * @param {string} opts.entity         audit-log name, e.g. 'Zone'
 * @param {string} opts.action         audit prefix, e.g. 'zone'
 * @param {string[]} [opts.searchFields]
 * @param {string[]} [opts.filterFields]  query params copied into the filter when present
 * @param {string[]} [opts.sortFields]
 * @param {string} [opts.defaultSort]
 * @param {(doc) => void|Promise<void>} [opts.onChange]  e.g. cache invalidation
 */
export function crudController({ Model, entity, action, searchFields = [], filterFields = [], sortFields = ['createdAt'], defaultSort = '-createdAt', onChange }) {
  const changed = async () => {
    if (onChange) await onChange()
  }
  const out = (doc) => {
    const obj = doc.toObject({ flattenMaps: true }) // Maps (e.g. blood stock) as plain objects, or JSON shows {}
    obj.id = obj._id
    return obj
  }

  return {
    async list(req, res) {
      const q = parseListQuery(req.query, { allowedSort: sortFields, defaultSort, maxLimit: 200 })
      const filter = {}
      if (q.search && searchFields.length) {
        const rx = new RegExp(escapeRegex(q.search), 'i')
        filter.$or = searchFields.map((f) => ({ [f]: rx }))
      }
      for (const field of filterFields) {
        const value = req.query[field]
        if (value === undefined || value === '') continue
        filter[field] = value === 'true' ? true : value === 'false' ? false : String(value)
      }
      const [items, total] = await Promise.all([
        Model.find(filter).sort(q.sort).skip(q.skip).limit(q.limit),
        Model.countDocuments(filter),
      ])
      res.json({ success: true, data: items.map(out), meta: listMeta(q, total) })
    },

    async getOne(req, res) {
      const doc = await Model.findById(req.params.id)
      if (!doc) throw new ApiError(404, `${entity} not found`)
      res.json({ success: true, data: out(doc) })
    },

    async create(req, res) {
      const doc = await Model.create(req.body)
      await changed()
      await audit(req, { action: `${action}.create`, entity, entityId: doc._id, after: doc })
      res.status(201).json({ success: true, data: out(doc) })
    },

    async update(req, res) {
      const doc = await Model.findById(req.params.id)
      if (!doc) throw new ApiError(404, `${entity} not found`)
      const before = doc.toObject()
      doc.set(req.body)
      await doc.save()
      await changed()
      await audit(req, { action: `${action}.update`, entity, entityId: doc._id, before, after: doc })
      res.json({ success: true, data: out(doc) })
    },

    async remove(req, res) {
      const doc = await Model.findById(req.params.id)
      if (!doc) throw new ApiError(404, `${entity} not found`)
      await doc.deleteOne()
      await changed()
      await audit(req, { action: `${action}.delete`, entity, entityId: doc._id, before: doc })
      res.json({ success: true, message: `${entity} deleted` })
    },
  }
}
