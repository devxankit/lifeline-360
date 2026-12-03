import { Router } from 'express'
import { z } from 'zod'
import * as bb from '../../controllers/bloodbank/bloodbank.controller.js'
import { protect, requireRole } from '../../middleware/authMiddleware.js'
import { validate } from '../../middleware/validate.js'
import { bloodRespondSchema } from '../../validation/labSchemas.js'
import { bloodStockSchema } from '../../validation/supportSchemas.js'

/**
 * Blood Bank panel (web, /blood-bank). Mounted at /api/v1/bloodbank.
 * Sign-in: /auth/otp/* with app "bloodbank". Registration + KYC: /partner/*.
 */
const router = Router()

router.use(protect, requireRole('blood_bank'), bb.loadBank)
router.get('/overview', bb.overview)
router.put('/availability', validate(z.object({ accepting: z.boolean() })), bb.setAvailability)
router.get('/stock', bb.getStock)
router.put('/stock', validate(bloodStockSchema), bb.updateStock)
router.get('/requests', bb.listRequests)
router.get('/requests/:id', bb.getRequest)
router.post('/requests/:id/respond', validate(bloodRespondSchema), bb.respondRequest)
router.post('/requests/:id/collected', validate(z.object({ code: z.string().trim().regex(/^\d{4}$/, 'Enter the 4-digit code') })), bb.collected)

export default router
