import { Router } from 'express'
import * as auth from '../../../controllers/admin/auth.controller.js'
import { protectAdmin } from '../../../middleware/authMiddleware.js'
import { validate } from '../../../middleware/validate.js'
import { adminAuthLimiter } from '../../../middleware/rateLimiter.js'
import {
  adminLoginSchema,
  adminTwoFactorSchema,
  changePasswordSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  totpCodeSchema,
  updateAdminProfileSchema,
} from '../../../validation/authSchemas.js'

/** Admin panel sign-in. Mounted at /api/v1/admin/auth. */
const router = Router()

router.post('/login', adminAuthLimiter, validate(adminLoginSchema), auth.login)
router.post('/2fa/verify', adminAuthLimiter, validate(adminTwoFactorSchema), auth.verifyTwoFactor)
router.post('/refresh', auth.refresh)
router.post('/logout', auth.logout)
router.post('/forgot-password', adminAuthLimiter, validate(forgotPasswordSchema), auth.forgotPassword)
router.post('/reset-password', adminAuthLimiter, validate(resetPasswordSchema), auth.resetPassword)

router.use(protectAdmin)
router.get('/me', auth.me)
router.patch('/me', validate(updateAdminProfileSchema), auth.updateMe)
router.post('/change-password', validate(changePasswordSchema), auth.changePassword)
router.post('/2fa/setup', auth.setupTwoFactor)
router.post('/2fa/enable', validate(totpCodeSchema), auth.enableTwoFactor)
router.post('/2fa/disable', validate(totpCodeSchema), auth.disableTwoFactor)

export default router
