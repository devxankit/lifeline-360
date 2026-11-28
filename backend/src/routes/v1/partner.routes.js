import { Router } from 'express'
import * as partner from '../../controllers/partner/partner.controller.js'
import { protect, requireRole } from '../../middleware/authMiddleware.js'
import { uploadDocument } from '../../middleware/upload.js'

/**
 * Driver app and Partner app (vendor / caretaker): profile, bank, KYC documents.
 * Mounted at /api/v1/partner. The role comes from the app the person signed in to.
 */
const router = Router()

router.use(protect, requireRole('driver', 'vendor', 'caretaker'))
router.get('/me', partner.me)
router.put('/profile', partner.updateProfile)
router.put('/bank', partner.updateBank)
router.post('/documents/:type', uploadDocument, partner.uploadDocument)
router.post('/submit', partner.submit)
router.get('/files/:id', partner.file)

export default router
