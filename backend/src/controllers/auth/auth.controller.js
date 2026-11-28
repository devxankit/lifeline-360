import User from '../../models/auth/User.js'
import Device from '../../models/auth/Device.js'
import { ApiError } from '../../utils/ApiError.js'
import { consumeOtp, sendOtp, verifyOtp } from '../../services/otp.service.js'
import { issueTokens, revokeAllFor, revokeRefreshToken, rotateRefreshToken } from '../../services/token.service.js'

/** Which role each app needs. The Partner app accepts either partner role. */
const APP_ROLES = { user: ['customer'], driver: ['driver'], partner: ['vendor', 'caretaker'] }

/** POST /api/v1/auth/otp/send  { phone, app } */
export async function sendLoginOtp(req, res) {
  const { phone } = req.body
  const existing = await User.findOne({ phone }).select('status')
  if (existing?.status === 'blocked') {
    throw new ApiError(403, 'Your account has been blocked. Contact support.', { code: 'ACCOUNT_BLOCKED' })
  }
  const result = await sendOtp(phone)
  res.json({ success: true, message: 'Code sent', data: result })
}

/**
 * POST /api/v1/auth/otp/verify  { phone, app, code, role? }
 * Creates the account on first sign-in. Signing in to the Driver or Partner
 * app adds that role; KYC (Phase 4) then decides whether the person may work.
 */
export async function verifyLoginOtp(req, res) {
  const { phone, code, app, role } = req.body
  await verifyOtp(phone, code, 'login', { consume: false })

  let user = await User.findOne({ phone })
  const isNewUser = !user
  if (!user) user = new User({ phone, roles: [] })

  if (user.status === 'blocked') {
    throw new ApiError(403, 'Your account has been blocked. Contact support.', { code: 'ACCOUNT_BLOCKED' })
  }
  if (user.status === 'deleted') {
    user.status = 'active'
    user.roles = []
  }

  const allowed = APP_ROLES[app]
  const hasAppRole = user.roles.some((r) => allowed.includes(r))
  if (!hasAppRole) {
    if (app === 'partner' && !role) {
      throw new ApiError(422, 'Choose whether you are a medicine vendor or a caretaker.', {
        code: 'ROLE_REQUIRED',
        fieldErrors: { role: 'Choose a role' },
      })
    }
    user.roles.push(app === 'partner' ? role : allowed[0])
  }

  user.lastLoginAt = new Date()
  await user.save()
  await consumeOtp(phone)

  const tokens = await issueTokens({ subjectType: 'user', subject: user._id, app, req })
  res.json({
    success: true,
    data: { ...tokens, isNewUser, user: user.toPublic() },
  })
}

/** POST /api/v1/auth/refresh  { refreshToken } */
export async function refresh(req, res) {
  const result = await rotateRefreshToken(req.body.refreshToken, 'user', req)
  const user = await User.findById(result.subject)
  if (!user || user.status !== 'active') throw new ApiError(401, 'Session expired', { code: 'USER_INACTIVE' })
  res.json({
    success: true,
    data: { accessToken: result.accessToken, refreshToken: result.refreshToken, refreshExpiresAt: result.refreshExpiresAt },
  })
}

/** POST /api/v1/auth/logout  { refreshToken, fcmToken? } */
export async function logout(req, res) {
  await revokeRefreshToken(req.body?.refreshToken)
  if (req.body?.fcmToken) await Device.deleteOne({ fcmToken: req.body.fcmToken, user: req.user._id })
  res.json({ success: true, message: 'Signed out' })
}

/** POST /api/v1/auth/logout-all */
export async function logoutAll(req, res) {
  await revokeAllFor('user', req.user._id)
  await Device.deleteMany({ user: req.user._id })
  res.json({ success: true, message: 'Signed out on all devices' })
}

/** GET /api/v1/auth/me */
export async function getMe(req, res) {
  res.json({ success: true, data: { user: req.user.toPublic() } })
}

/** PATCH /api/v1/auth/me */
export async function updateMe(req, res) {
  const user = req.user
  Object.assign(user, req.body)
  if (user.name) user.profileCompleted = true
  await user.save()
  res.json({ success: true, data: { user: user.toPublic() } })
}

/** DELETE /api/v1/auth/me — store-required account deletion. Keeps the record for bookings/ledger, strips personal data. */
export async function deleteMe(req, res) {
  const user = req.user
  user.status = 'deleted'
  user.name = ''
  user.email = ''
  user.dob = ''
  user.avatarUrl = ''
  user.phone = `deleted:${user._id}`
  user.roles = []
  await user.save()
  await revokeAllFor('user', user._id)
  await Device.deleteMany({ user: user._id })
  res.json({ success: true, message: 'Your account has been deleted' })
}

/** POST /api/v1/auth/devices — register / refresh the FCM token for push. */
export async function registerDevice(req, res) {
  const { fcmToken, platform, appVersion = '', deviceModel = '' } = req.body
  await Device.findOneAndUpdate(
    { fcmToken },
    { user: req.user._id, app: req.clientApp, platform, appVersion, deviceModel, lastSeenAt: new Date() },
    { upsert: true }
  )
  res.json({ success: true, message: 'Device registered' })
}
