import { APP_ROLES, CaretakerAccount, CustomerAccount, DriverAccount, VendorAccount, accountModel } from '../../models/auth/accounts.js'
import AdminUser from '../../models/auth/AdminUser.js'
import AuditLog from '../../models/system/AuditLog.js'
import Enquiry from '../../models/content/Enquiry.js'
import { Partner } from '../../models/partners/index.js'
import MedicineOrder from '../../models/bookings/MedicineOrder.js'
import NursingBooking, { NURSING_ACTIVE } from '../../models/bookings/NursingBooking.js'
import LabBooking, { LAB_ACTIVE } from '../../models/bookings/LabBooking.js'
import DoctorAppointment from '../../models/bookings/DoctorAppointment.js'
import BloodRequest from '../../models/bookings/BloodRequest.js'

/** Sum over every login collection (each login account counts once). */
const countAllLogins = async (filter) => (await Promise.all(APP_ROLES.map((r) => accountModel(r).countDocuments(filter)))).reduce((a, b) => a + b, 0)

/**
 * GET /api/v1/admin/dashboard — Phase 1 numbers. Bookings, revenue and the
 * service-wise analytics from the Scope of Work join here in later phases.
 */
export async function summary(req, res) {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000)
  const [customers, drivers, vendors, caretakers, newToday, blocked, staff, recent, newEnquiries, kycPending, medicineActive, nursingActive, labActive, doctorUpcoming, bloodOpen] = await Promise.all([
    CustomerAccount.countDocuments({ status: { $ne: 'deleted' } }),
    DriverAccount.countDocuments({ status: { $ne: 'deleted' } }),
    VendorAccount.countDocuments({ status: { $ne: 'deleted' } }),
    CaretakerAccount.countDocuments({ status: { $ne: 'deleted' } }),
    countAllLogins({ createdAt: { $gte: since } }),
    countAllLogins({ status: 'blocked' }),
    AdminUser.countDocuments({ status: 'active' }),
    AuditLog.find().sort({ createdAt: -1 }).limit(8).select('actorName action entity createdAt').lean(),
    Enquiry.countDocuments({ status: 'new' }),
    Partner.countDocuments({ status: 'pending' }),
    MedicineOrder.countDocuments({ status: { $in: ['searching', 'new', 'quote_sent', 'packing', 'ready'] } }),
    NursingBooking.countDocuments({ status: { $in: NURSING_ACTIVE } }),
    LabBooking.countDocuments({ status: { $in: LAB_ACTIVE } }),
    DoctorAppointment.countDocuments({ status: 'booked', startAt: { $gte: new Date() } }),
    BloodRequest.countDocuments({ status: { $in: ['pending', 'accepted'] } }),
  ])
  res.json({
    success: true,
    data: { users: { customers, drivers, vendors, caretakers, newToday, blocked }, staff, newEnquiries, kycPending, medicineActive, nursingActive, labActive, doctorUpcoming, bloodOpen, recentActivity: recent },
  })
}
