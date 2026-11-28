import { Router } from 'express'
import * as ambulance from '../../controllers/app/ambulance.controller.js'
import { protect, requireRole } from '../../middleware/authMiddleware.js'
import { validate } from '../../middleware/validate.js'
import { ambulanceEstimateSchema, createAmbulanceSchema, reasonSchema } from '../../validation/bookingSchemas.js'

/** User app (customers). Mounted at /api/v1/app. */
const router = Router()
router.use(protect, requireRole('customer'))

router.post('/ambulance/estimate', validate(ambulanceEstimateSchema), ambulance.estimate)
router.post('/ambulance/bookings', validate(createAmbulanceSchema), ambulance.create)
router.get('/ambulance/bookings', ambulance.list)
router.get('/ambulance/bookings/:id', ambulance.getOne)
router.post('/ambulance/bookings/:id/cancel', validate(reasonSchema), ambulance.cancel)
router.post('/ambulance/bookings/:id/retry', ambulance.retry)

export default router
