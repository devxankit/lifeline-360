import { Router } from 'express'
import authRoutes from './auth.routes.js'
import adminRoutes from './admin/index.js'
import publicRoutes from './public.routes.js'
import partnerRoutes from './partner.routes.js'
import appRoutes from './app.routes.js'
import driverRoutes from './driver.routes.js'
import meRoutes from './me.routes.js'

/**
 * API v1, grouped by audience (see docs/BACKEND-MASTER-PLAN.md):
 *   /auth     mobile-app sign-in      /admin    Master Admin panel
 *   /public   website + app content (bootstrap, FAQs, legal, banners, enquiries)
 *   /partner  Driver + Partner apps: profile, bank, KYC documents
 *   /app      User app (customers): ambulance bookings
 *   /driver   Driver app: online status, location, offers, trips
 */
const router = Router()

router.use('/auth', authRoutes)
router.use('/public', publicRoutes)
router.use('/partner', partnerRoutes)
router.use('/app', appRoutes)
router.use('/driver', driverRoutes)
router.use('/me', meRoutes)
router.use('/admin', adminRoutes)

export default router
