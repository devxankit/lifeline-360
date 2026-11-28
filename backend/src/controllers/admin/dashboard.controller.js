import User from '../../models/auth/User.js'
import AdminUser from '../../models/auth/AdminUser.js'
import AuditLog from '../../models/system/AuditLog.js'
import Enquiry from '../../models/content/Enquiry.js'
import { Partner } from '../../models/partners/index.js'

/**
 * GET /api/v1/admin/dashboard — Phase 1 numbers. Bookings, revenue and the
 * service-wise analytics from the Scope of Work join here in later phases.
 */
export async function summary(req, res) {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000)
  const [customers, drivers, vendors, caretakers, newToday, blocked, staff, recent, newEnquiries, kycPending] = await Promise.all([
    User.countDocuments({ roles: 'customer', status: { $ne: 'deleted' } }),
    User.countDocuments({ roles: 'driver', status: { $ne: 'deleted' } }),
    User.countDocuments({ roles: 'vendor', status: { $ne: 'deleted' } }),
    User.countDocuments({ roles: 'caretaker', status: { $ne: 'deleted' } }),
    User.countDocuments({ createdAt: { $gte: since } }),
    User.countDocuments({ status: 'blocked' }),
    AdminUser.countDocuments({ status: 'active' }),
    AuditLog.find().sort({ createdAt: -1 }).limit(8).select('actorName action entity createdAt').lean(),
    Enquiry.countDocuments({ status: 'new' }),
    Partner.countDocuments({ status: 'pending' }),
  ])
  res.json({
    success: true,
    data: { users: { customers, drivers, vendors, caretakers, newToday, blocked }, staff, newEnquiries, kycPending, recentActivity: recent },
  })
}
