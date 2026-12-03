import BloodRequest, { BLOOD_STATUSES } from '../../models/bookings/BloodRequest.js'
import { CustomerAccount } from '../../models/auth/accounts.js'
import { BloodBank } from '../../models/catalog/index.js'
import { Partner } from '../../models/partners/index.js'
import { markCollected, respond } from '../../services/blood.service.js'
import { BLOOD_GROUPS, ensureListing } from '../../services/bloodbank.service.js'
import { ApiError } from '../../utils/ApiError.js'
import { escapeRegex, listMeta, parseListQuery } from '../../utils/pagination.js'

/**
 * Blood Bank panel (/blood-bank on the web), mounted at /api/v1/bloodbank.
 * Registration and KYC use the shared partner endpoints (/api/v1/partner/*);
 * everything here needs an approved bank and only ever touches its own
 * listing and the requests sent to it.
 */

/** Loads the signed-in bank: req.partner + req.bank. Refuses until KYC is approved. */
export async function loadBank(req, res, next) {
  const partner = await Partner.findOne({ user: req.user._id, role: 'blood_bank' })
  if (!partner) throw new ApiError(403, 'Register your blood bank first', { code: 'NOT_REGISTERED' })
  if (partner.status !== 'approved') {
    throw new ApiError(403, partner.status === 'suspended' ? 'Your blood bank is suspended. Contact Lifeline 360 support.' : 'Your blood bank is not verified yet', { code: 'NOT_APPROVED', status: partner.status })
  }
  // Approved before listings were linked (or the listing was deleted by an admin): create it now.
  let bank = partner.details?.bankCode ? await BloodBank.findOne({ code: partner.details.bankCode }) : null
  if (!bank) bank = await ensureListing(partner)
  req.partner = partner
  req.bank = bank
  next()
}

const stockOf = (bank) => {
  const s = Object.fromEntries(bank.stock || [])
  return Object.fromEntries(BLOOD_GROUPS.map((g) => [g, s[g] ?? 0]))
}

const bankOut = (bank) => ({
  code: bank.code,
  name: bank.name,
  area: bank.area,
  city: bank.city,
  address: bank.address,
  phone: bank.phone,
  hours: bank.hours,
  components: bank.components,
  accepting: bank.accepting !== false,
  stock: stockOf(bank),
  stockUpdatedAt: bank.stockUpdatedAt || bank.updatedAt,
})

/** A request as the bank sees it: who is asking and how to reach them. */
function requestView(r, requester) {
  return {
    id: r._id,
    code: r.code,
    status: r.status,
    group: r.group,
    component: r.component,
    units: r.units,
    urgency: r.urgency,
    patient: r.patient,
    hospital: r.hospital,
    hasPrescription: r.hasPrescription,
    contactPhone: r.contactPhone,
    requester: requester ? { name: requester.name || '', phone: requester.phone } : undefined,
    reservedUntil: r.reservedUntil,
    bankNote: r.bankNote,
    cancelReason: r.cancelReason,
    cancelledBy: r.cancelledBy,
    timeline: r.timeline,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  }
}

async function ownRequest(req) {
  const r = await BloodRequest.findOne({ _id: req.params.id, 'bank.code': req.bank.code })
  if (!r) throw new ApiError(404, 'Request not found')
  return r
}

const startOfDay = (d = new Date()) => new Date(d.getFullYear(), d.getMonth(), d.getDate())

/* -------------------------------------------------------------- dashboard */

/** GET /bloodbank/overview — the dashboard in one call. */
export async function overview(req, res) {
  const code = req.bank.code
  const today = startOfDay()
  const weekAgo = new Date(today.getTime() - 6 * 86400000)
  const [byStatus, todayRows, pendingList, week] = await Promise.all([
    BloodRequest.aggregate([{ $match: { 'bank.code': code } }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
    BloodRequest.aggregate([{ $match: { 'bank.code': code, updatedAt: { $gte: today } } }, { $group: { _id: '$status', n: { $sum: 1 }, units: { $sum: '$units' } } }]),
    BloodRequest.find({ 'bank.code': code, status: 'pending' }).sort({ createdAt: 1 }).limit(50).lean(),
    BloodRequest.aggregate([
      { $match: { 'bank.code': code, createdAt: { $gte: weekAgo } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: '+05:30' } }, n: { $sum: 1 }, units: { $sum: '$units' } } },
    ]),
  ])
  const counts = Object.fromEntries(BLOOD_STATUSES.map((s) => [s, 0]))
  for (const row of byStatus) counts[row._id] = row.n
  const todayBy = Object.fromEntries(todayRows.map((r) => [r._id, r]))
  const rank = { Critical: 0, Urgent: 1, Planned: 2 }
  pendingList.sort((a, b) => rank[a.urgency] - rank[b.urgency] || a.createdAt - b.createdAt)
  const stock = stockOf(req.bank)
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(weekAgo.getTime() + i * 86400000)
    const key = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(d)
    const row = week.find((w) => w._id === key)
    return { date: key, requests: row?.n || 0, units: row?.units || 0 }
  })
  res.json({
    success: true,
    data: {
      bank: bankOut(req.bank),
      counts,
      today: {
        accepted: todayBy.accepted?.n || 0,
        unitsReserved: todayBy.accepted?.units || 0,
        collected: todayBy.collected?.n || 0,
        declined: todayBy.declined?.n || 0,
      },
      totalUnits: Object.values(stock).reduce((a, b) => a + b, 0),
      lowStock: BLOOD_GROUPS.filter((g) => stock[g] <= 3),
      pending: pendingList.slice(0, 6).map((r) => requestView(r)),
      pendingByUrgency: { Critical: pendingList.filter((r) => r.urgency === 'Critical').length, Urgent: pendingList.filter((r) => r.urgency === 'Urgent').length, Planned: pendingList.filter((r) => r.urgency === 'Planned').length },
      week: days,
    },
  })
}

/** PUT /bloodbank/availability { accepting } — the "taking requests" switch customers see. */
export async function setAvailability(req, res) {
  req.bank.accepting = req.body.accepting
  await req.bank.save()
  res.json({ success: true, data: bankOut(req.bank) })
}

/* -------------------------------------------------------------- stock */

export async function getStock(req, res) {
  res.json({ success: true, data: bankOut(req.bank) })
}

/** PUT /bloodbank/stock { stock: { 'A+': 12, … } } — only the groups sent change. */
export async function updateStock(req, res) {
  for (const g of BLOOD_GROUPS) if (req.body.stock[g] != null) req.bank.stock.set(g, req.body.stock[g])
  req.bank.stockUpdatedAt = new Date()
  await req.bank.save()
  res.json({ success: true, data: bankOut(req.bank) })
}

/* -------------------------------------------------------------- requests */

const LIST_STATUS = {
  pending: ['pending'],
  active: ['pending', 'accepted'],
  accepted: ['accepted'],
  history: ['collected', 'declined', 'cancelled'],
  collected: ['collected'],
  declined: ['declined'],
  cancelled: ['cancelled'],
}

/** GET /bloodbank/requests?status=pending|active|accepted|history|…&group&urgency&search&page — urgent first, then oldest. */
export async function listRequests(req, res) {
  const q = parseListQuery(req.query, { allowedSort: ['createdAt'] })
  const match = { 'bank.code': req.bank.code }
  if (LIST_STATUS[req.query.status]) match.status = { $in: LIST_STATUS[req.query.status] }
  if (BLOOD_GROUPS.includes(req.query.group)) match.group = req.query.group
  if (['Critical', 'Urgent', 'Planned'].includes(req.query.urgency)) match.urgency = req.query.urgency
  if (q.search) {
    const rx = new RegExp(escapeRegex(q.search), 'i')
    match.$or = [{ code: rx }, { patient: rx }, { hospital: rx }, { contactPhone: rx }]
  }
  const history = req.query.status === 'history' || ['collected', 'declined', 'cancelled'].includes(req.query.status)
  const sort = history ? { updatedAt: -1 } : { statusRank: 1, urgencyRank: 1, createdAt: 1 }
  const [items, total, pending] = await Promise.all([
    BloodRequest.aggregate([
      { $match: match },
      {
        $addFields: {
          statusRank: { $indexOfArray: [['pending', 'accepted', 'collected', 'declined', 'cancelled'], '$status'] },
          urgencyRank: { $indexOfArray: [['Critical', 'Urgent', 'Planned'], '$urgency'] },
        },
      },
      { $sort: sort },
      { $skip: q.skip },
      { $limit: q.limit },
    ]),
    BloodRequest.countDocuments(match),
    BloodRequest.countDocuments({ 'bank.code': req.bank.code, status: 'pending' }),
  ])
  const users = await CustomerAccount.find({ _id: { $in: items.map((r) => r.customer) } }).select('name phone').lean()
  const byId = new Map(users.map((u) => [String(u._id), u]))
  res.json({ success: true, data: items.map((r) => requestView(r, byId.get(String(r.customer)))), meta: { ...listMeta(q, total), pending } })
}

async function withRequester(r) {
  return requestView(r, await CustomerAccount.findById(r.customer).select('name phone').lean())
}

export async function getRequest(req, res) {
  res.json({ success: true, data: await withRequester(await ownRequest(req)) })
}

/** POST /bloodbank/requests/:id/respond { decision: accept|decline, note, reserveHours } */
export async function respondRequest(req, res) {
  await ownRequest(req)
  if (req.body.decision === 'decline' && !req.body.note) throw ApiError.validation('Please correct the highlighted fields.', { note: 'Tell the requester why (they see this)' })
  const r = await respond(req.params.id, req.body, 'blood bank')
  res.json({ success: true, data: await withRequester(r) })
}

/** POST /bloodbank/requests/:id/collected { code } — the 4-digit code the requester shows at the counter. */
export async function collected(req, res) {
  const current = await ownRequest(req)
  if (current.status !== 'accepted') throw new ApiError(409, 'Only reserved requests can be marked collected', { code: 'STALE' })
  if (current.collectCode && req.body.code !== current.collectCode) throw ApiError.validation('Please correct the highlighted fields.', { code: 'That code doesn’t match. Ask the requester for the code shown in their app.' })
  const r = await markCollected(req.params.id, { by: 'blood bank' })
  res.json({ success: true, data: await withRequester(r) })
}
