import AmbulanceBooking, { ACTIVE_STATUSES, AMBULANCE_STATUSES } from '../../models/bookings/AmbulanceBooking.js'
import DriverPresence from '../../models/partners/DriverPresence.js'
import { Partner } from '../../models/partners/index.js'
import User from '../../models/auth/User.js'
import { adminAssign, bookingOut, cancelBooking } from '../../services/dispatch.service.js'
import { audit } from '../../services/audit.service.js'
import { ApiError } from '../../utils/ApiError.js'
import { escapeRegex, listMeta, parseListQuery } from '../../utils/pagination.js'

const withCustomer = (q) => q.populate('customer', 'name phone')

/** GET /api/v1/admin/operations/live — active ambulance trips + online drivers for the live board. */
export async function live(req, res) {
  const [bookings, presences] = await Promise.all([
    withCustomer(AmbulanceBooking.find({ status: { $in: [...ACTIVE_STATUSES, 'no_driver'] } }).sort({ createdAt: 1 })),
    DriverPresence.find({ online: true }).lean(),
  ])
  const partners = await Partner.find({ _id: { $in: presences.map((p) => p.partner) } }).select('displayName details.vehicle status user').lean()
  const users = await User.find({ _id: { $in: presences.map((p) => p.user) } }).select('phone').lean()
  const byPartner = new Map(partners.map((p) => [String(p._id), p]))
  const phones = new Map(users.map((u) => [String(u._id), u.phone]))
  res.json({
    success: true,
    data: {
      bookings: bookings.map((b) => bookingOut(b, 'admin')),
      drivers: presences.map((p) => {
        const partner = byPartner.get(String(p.partner))
        return {
          user: p.user,
          name: partner?.displayName,
          phone: phones.get(String(p.user)),
          plate: partner?.details?.vehicle?.plate,
          ambulanceType: p.ambulanceType,
          location: p.location,
          locationAt: p.locationAt,
          busyWith: p.busyWith,
          onlineSince: p.onlineSince,
        }
      }),
    },
  })
}

/** GET /api/v1/admin/bookings/ambulance?status&search&from&to */
export async function list(req, res) {
  const q = parseListQuery(req.query, { allowedSort: ['createdAt'] })
  const filter = {}
  if (AMBULANCE_STATUSES.includes(req.query.status)) filter.status = req.query.status
  if (req.query.status === 'active') filter.status = { $in: ACTIVE_STATUSES }
  if (q.search) {
    const rx = new RegExp(escapeRegex(q.search), 'i')
    filter.$or = [{ code: rx }, { 'patient.name': rx }, { 'pickup.address': rx }, { 'hospital.name': rx }, { 'driverSnapshot.name': rx }, { 'driverSnapshot.plate': rx }]
  }
  const [items, total] = await Promise.all([withCustomer(AmbulanceBooking.find(filter).sort(q.sort).skip(q.skip).limit(q.limit)), AmbulanceBooking.countDocuments(filter)])
  res.json({ success: true, data: items.map((b) => bookingOut(b, 'admin')), meta: listMeta(q, total) })
}

/** GET /api/v1/admin/bookings/ambulance/:id */
export async function getOne(req, res) {
  const b = await withCustomer(AmbulanceBooking.findById(req.params.id)).populate('offers.driver', 'name phone')
  if (!b) throw new ApiError(404, 'Booking not found')
  res.json({ success: true, data: bookingOut(b, 'admin') })
}

/** POST /api/v1/admin/bookings/ambulance/:id/assign  { driverId } */
export async function assign(req, res) {
  const b = await adminAssign(req.params.id, req.body.driverId)
  await audit(req, { action: 'operations.assign', entity: 'AmbulanceBooking', entityId: b._id, meta: { code: b.code, driver: req.body.driverId } })
  res.json({ success: true, data: bookingOut(b, 'admin') })
}

/** POST /api/v1/admin/bookings/ambulance/:id/cancel  { reason } */
export async function cancel(req, res) {
  const b = await cancelBooking(req.params.id, { by: 'admin', reason: req.body.reason })
  await audit(req, { action: 'operations.cancel', entity: 'AmbulanceBooking', entityId: b._id, meta: { code: b.code, reason: req.body.reason } })
  res.json({ success: true, data: bookingOut(b, 'admin') })
}
