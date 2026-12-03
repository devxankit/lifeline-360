import { Router } from 'express'
import * as lab from '../../controllers/lab/labPanel.controller.js'
import { protect, requireRole } from '../../middleware/authMiddleware.js'
import { uploadDocument } from '../../middleware/upload.js'
import { validate } from '../../middleware/validate.js'
import { assignCollectorSchema, collectorSchema, labCancelSchema, labTestPatchSchema, labTestSchema, rescheduleSchema } from '../../validation/labPanelSchemas.js'

/**
 * Laboratory panel (web, /lab). Mounted at /api/v1/lab. Sign-in, profile,
 * bank and KYC documents use /auth and /partner with app 'lab'.
 */
const router = Router()
router.use(protect, requireRole('lab'), lab.loadLab)

router.get('/dashboard', lab.dashboard)
router.get('/categories', lab.categories)

// Tests & packages can be prepared during review; they go live once the lab is approved.
router.get('/tests', lab.tests)
router.post('/tests', validate(labTestSchema), lab.createTest)
router.put('/tests/:id', validate(labTestSchema), lab.updateTest)
router.patch('/tests/:id', validate(labTestPatchSchema), lab.setTestActive)
router.delete('/tests/:id', lab.deleteTest)

router.get('/collectors', lab.collectors)
router.post('/collectors', validate(collectorSchema), lab.addCollector)
router.put('/collectors/:id', validate(collectorSchema), lab.updateCollector)
router.delete('/collectors/:id', lab.removeCollector)

router.get('/slots', lab.slots)
router.get('/schedule', lab.requireApproved, lab.schedule)
router.get('/bookings', lab.requireApproved, lab.bookings)
router.get('/bookings/:id', lab.requireApproved, lab.booking)
router.post('/bookings/:id/assign', lab.requireApproved, validate(assignCollectorSchema), lab.assign)
router.post('/bookings/:id/collected', lab.requireApproved, lab.collected)
router.post('/bookings/:id/processing', lab.requireApproved, lab.processing)
router.post('/bookings/:id/cash', lab.requireApproved, lab.cash)
router.post('/bookings/:id/report', lab.requireApproved, uploadDocument, lab.report)
router.get('/bookings/:id/report', lab.requireApproved, lab.reportFile)
router.post('/bookings/:id/reschedule', lab.requireApproved, validate(rescheduleSchema), lab.reschedule)
router.post('/bookings/:id/cancel', lab.requireApproved, validate(labCancelSchema), lab.cancel)

router.get('/reports', lab.requireApproved, lab.reports)
router.get('/patients', lab.requireApproved, lab.patients)
router.get('/transactions', lab.transactions)

export default router
