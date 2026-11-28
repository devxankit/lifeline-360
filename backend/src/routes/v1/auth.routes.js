import { Router } from 'express'
import * as auth from '../../controllers/auth/auth.controller.js'
import { protect } from '../../middleware/authMiddleware.js'
import { validate } from '../../middleware/validate.js'
import { otpLimiter, otpVerifyLimiter } from '../../middleware/rateLimiter.js'
import {
  refreshSchema,
  registerDeviceSchema,
  sendOtpSchema,
  updateMeSchema,
  verifyOtpSchema,
} from '../../validation/authSchemas.js'

/** Mobile-app sign-in (User, Driver, Partner apps). Mounted at /api/v1/auth. */
const router = Router()

router.post('/otp/send', otpLimiter, validate(sendOtpSchema), auth.sendLoginOtp)
router.post('/otp/verify', otpVerifyLimiter, validate(verifyOtpSchema), auth.verifyLoginOtp)
router.post('/refresh', validate(refreshSchema), auth.refresh)

router.use(protect)
router.post('/logout', auth.logout)
router.post('/logout-all', auth.logoutAll)
router.get('/me', auth.getMe)
router.patch('/me', validate(updateMeSchema), auth.updateMe)
router.delete('/me', auth.deleteMe)
router.post('/devices', validate(registerDeviceSchema), auth.registerDevice)

export default router
