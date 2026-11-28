import { Router } from 'express'
import authRoutes from './auth.routes.js'
import * as staff from '../../../controllers/admin/staff.controller.js'
import * as roles from '../../../controllers/admin/roles.controller.js'
import * as users from '../../../controllers/admin/users.controller.js'
import * as auditLogs from '../../../controllers/admin/audit.controller.js'
import * as dashboard from '../../../controllers/admin/dashboard.controller.js'
import * as settings from '../../../controllers/admin/settings.controller.js'
import * as enquiries from '../../../controllers/admin/enquiries.controller.js'
import * as media from '../../../controllers/admin/media.controller.js'
import { banners, faqs, legalPages, zones } from '../../../controllers/admin/content.controller.js'
import { hasPermission, protectAdmin, requirePermission as can } from '../../../middleware/authMiddleware.js'
import { validate } from '../../../middleware/validate.js'
import { createStaffSchema, roleSchema, updateStaffSchema } from '../../../validation/authSchemas.js'
import { bannerSchema, enquiryUpdateSchema, faqSchema, legalPageSchema, zoneSchema } from '../../../validation/contentSchemas.js'
import { uploadImage } from '../../../middleware/upload.js'
import * as catalog from '../../../controllers/admin/catalog.controller.js'
import * as partners from '../../../controllers/admin/partners.controller.js'
import * as operations from '../../../controllers/admin/operations.controller.js'
import { adminAssignSchema, requiredReasonSchema } from '../../../validation/bookingSchemas.js'
import { docTypeSchema, reviewDocSchema, reviewPartnerSchema } from '../../../validation/partnerSchemas.js'

/**
 * Master Admin API. Mounted at /api/v1/admin. Everything except /auth needs a
 * signed-in admin; each route then checks its own permission key
 * (config/permissions.js). Later phases add their routers here.
 */
const router = Router()

router.use('/auth', authRoutes)
router.use(protectAdmin)

router.get('/dashboard', can('dashboard.view'), dashboard.summary)

router.get('/staff', can('staff.view'), staff.list)
router.get('/staff/:id', can('staff.view'), staff.getOne)
router.post('/staff', can('staff.write'), validate(createStaffSchema), staff.create)
router.patch('/staff/:id', can('staff.write'), validate(updateStaffSchema), staff.update)
router.delete('/staff/:id', can('staff.write'), staff.remove)

router.get('/roles/permissions', can('staff.view'), roles.permissions)
router.get('/roles', can('staff.view'), roles.list)
router.post('/roles', can('roles.write'), validate(roleSchema), roles.create)
router.put('/roles/:id', can('roles.write'), validate(roleSchema), roles.update)
router.delete('/roles/:id', can('roles.write'), roles.remove)

router.get('/users', can('users.view'), users.list)
router.get('/users/:id', can('users.view'), users.getOne)
router.patch('/users/:id/status', can('users.block'), users.setStatus)

router.get('/audit-logs', can('audit.view'), auditLogs.list)

// --- Phase 2: settings, content, enquiries ---
router.get('/settings', can('settings.view'), settings.get)
router.patch('/settings', can('settings.write'), settings.update)

/** Standard CRUD routes for one content resource. */
function resource(path, ctrl, schema, view, write) {
  router.get(path, can(view), ctrl.list)
  router.get(`${path}/:id`, can(view), ctrl.getOne)
  router.post(path, can(write), validate(schema), ctrl.create)
  router.put(`${path}/:id`, can(write), validate(schema), ctrl.update)
  router.delete(`${path}/:id`, can(write), ctrl.remove)
}
resource('/zones', zones, zoneSchema, 'settings.view', 'settings.write')
resource('/banners', banners, bannerSchema, 'content.view', 'content.write')
resource('/faqs', faqs, faqSchema, 'content.view', 'content.write')
resource('/legal-pages', legalPages, legalPageSchema, 'content.view', 'content.write')

router.post('/media', can('content.write'), uploadImage, media.upload)

// --- Phase 3: catalogue (doctors, medicines, lab tests, hospitals, …) — see config/catalogRegistry.js ---
/** Membership lists use membership.* permissions; every other list uses catalog.*. */
const catalogCan = (action) => (req, res, next) =>
  can(`${req.params.resource.startsWith('membership-') ? 'membership' : 'catalog'}.${action}`)(req, res, next)
router.get('/catalog/:resource', catalogCan('view'), catalog.resolve, catalog.list)
router.get('/catalog/:resource/:id', catalogCan('view'), catalog.resolve, catalog.getOne)
router.post('/catalog/:resource', catalogCan('write'), catalog.resolve, catalog.validateBody, catalog.create)
router.put('/catalog/:resource/:id', catalogCan('write'), catalog.resolve, catalog.validateBody, catalog.update)
router.delete('/catalog/:resource/:id', catalogCan('write'), catalog.resolve, catalog.remove)
router.post('/catalog-media', (req, res, next) => (hasPermission(req.admin, 'catalog.write') || hasPermission(req.admin, 'membership.write') ? next() : can('catalog.write')(req, res, next)), uploadImage, media.upload)

// --- Phase 4: partners (drivers, vendors, caretakers) & KYC ---
// Visibility per role (kyc.view or drivers/vendors/caretakers.view) is checked inside the controller.
router.get('/partners', partners.list)
router.get('/partners/:id', partners.getOne)
router.post('/partners/:id/review', validate(reviewPartnerSchema), partners.review)
router.post('/partners/:id/documents/:type/review', can('kyc.approve'), validate(reviewDocSchema), partners.reviewDocument)
router.get('/files/:id', partners.file)
router.get('/kyc-doc-types', can('kyc.view'), partners.docTypes.list)
router.post('/kyc-doc-types', can('kyc.approve'), validate(docTypeSchema), partners.docTypes.create)
router.put('/kyc-doc-types/:id', can('kyc.approve'), validate(docTypeSchema), partners.docTypes.update)
router.delete('/kyc-doc-types/:id', can('kyc.approve'), partners.docTypes.remove)

// --- Phase 5: ambulance dispatch ---
router.get('/operations/live', can('operations.view'), operations.live)
router.get('/bookings/ambulance', can('bookings.view'), operations.list)
router.get('/bookings/ambulance/:id', can('bookings.view'), operations.getOne)
router.post('/bookings/ambulance/:id/assign', can('operations.dispatch'), validate(adminAssignSchema), operations.assign)
router.post('/bookings/ambulance/:id/cancel', can('operations.dispatch'), validate(requiredReasonSchema), operations.cancel)

router.get('/enquiries', can('enquiries.view'), enquiries.list)
router.patch('/enquiries/:id', can('enquiries.write'), validate(enquiryUpdateSchema), enquiries.update)

export default router
