import { CATALOG, CATALOG_KEYS } from '../../config/catalogRegistry.js'
import { ApiError } from '../../utils/ApiError.js'

const HIDDEN = new Set(['_id', '__v', 'createdAt', 'updatedAt', 'active', 'sortOrder'])

/** Public shape: `id` is the stable code; internal fields dropped. */
function toPublic(doc) {
  const out = { id: doc.code }
  for (const [k, v] of Object.entries(doc)) if (!HIDDEN.has(k) && k !== 'code') out[k] = v
  return out
}

const sortFor = (r) => r.publicSort || { sortOrder: 1, createdAt: 1 }

async function activeItems(key, extraFilter = {}) {
  const r = CATALOG[key]
  return (await r.Model.find({ active: true, ...extraFilter }).sort(sortFor(r)).lean()).map(toPublic)
}

/**
 * GET /api/v1/public/catalog — every active catalogue list in one response,
 * plus `version` (latest edit time) so apps can cache it and skip re-downloading.
 */
export async function snapshot(req, res) {
  const keys = CATALOG_KEYS
  const [lists, latest] = await Promise.all([
    Promise.all(keys.map((k) => activeItems(k))),
    Promise.all(keys.map((k) => CATALOG[k].Model.findOne().sort({ updatedAt: -1 }).select('updatedAt').lean())),
  ])
  const version = latest.reduce((max, d) => Math.max(max, d?.updatedAt ? new Date(d.updatedAt).getTime() : 0), 0)
  // Deleted items don't bump updatedAt, so include counts in the version too.
  const signature = `${version}-${lists.map((l) => l.length).join('.')}`
  res.set('Cache-Control', 'public, max-age=60')
  res.json({ success: true, data: { version: signature, ...Object.fromEntries(keys.map((k, i) => [k, lists[i]])) } })
}

/** GET /api/v1/public/catalog/:resource?city=&state=&ayushman=true&kind=&category=&specialty= */
export async function list(req, res) {
  const r = CATALOG[req.params.resource]
  if (!r) throw new ApiError(404, 'Unknown catalogue')
  const filter = {}
  for (const f of r.filterFields || []) {
    const v = req.query[f]
    if (v === undefined || v === '') continue
    filter[f] = v === 'true' ? true : v === 'false' ? false : String(v)
  }
  res.set('Cache-Control', 'public, max-age=60')
  res.json({ success: true, data: await activeItems(req.params.resource, filter) })
}

/** GET /api/v1/public/hospital-cities — states/cities that have hospitals, with a centre point for distances. */
export async function hospitalCities(req, res) {
  const filter = { active: true }
  if (req.query.ayushman === 'true') filter.ayushman = true
  const rows = await CATALOG.hospitals.Model.aggregate([
    { $match: filter },
    {
      $group: {
        _id: { state: '$state', city: '$city' },
        lat: { $avg: '$location.lat' },
        lng: { $avg: '$location.lng' },
        count: { $sum: 1 },
      },
    },
    { $sort: { '_id.state': 1, '_id.city': 1 } },
  ])
  res.set('Cache-Control', 'public, max-age=300')
  res.json({
    success: true,
    data: rows.map((r) => ({ state: r._id.state, city: r._id.city, centre: r.lat != null ? [r.lat, r.lng] : null, count: r.count })),
  })
}
