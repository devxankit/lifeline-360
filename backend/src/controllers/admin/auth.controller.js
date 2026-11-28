import { env } from '../../config/env.js'
import AdminUser from '../../models/auth/AdminUser.js'
import { ApiError } from '../../utils/ApiError.js'
import { decrypt, encrypt, generateBase32Secret, randomToken, sha256, totpUri, verifyTotp } from '../../utils/crypto.js'
import { escapeHtml } from '../../utils/html.js'
import { audit } from '../../services/audit.service.js'
import { sendMail } from '../../services/mail.service.js'
import {
  ADMIN_REFRESH_COOKIE,
  clearAdminCookies,
  issueTokens,
  revokeAllFor,
  revokeRefreshToken,
  rotateRefreshToken,
  setAdminCookies,
  signTwoFactorTicket,
  verifyTwoFactorTicket,
} from '../../services/token.service.js'

const MAX_FAILED = 5
const LOCK_MINUTES = 15
const INVALID = () => new ApiError(401, 'Email or password is incorrect', { code: 'INVALID_CREDENTIALS' })

async function completeSignIn(req, res, admin) {
  admin.failedLogins = 0
  admin.lockedUntil = undefined
  admin.lastLoginAt = new Date()
  admin.lastLoginIp = req.ip
  await admin.save()

  const tokens = await issueTokens({ subjectType: 'admin', subject: admin._id, app: 'admin', req })
  setAdminCookies(res, tokens)
  await audit(req, { action: 'auth.login', entity: 'AdminUser', entityId: admin._id, actor: admin })

  await admin.populate('role')
  res.json({ success: true, data: { admin: admin.toPublic() } })
}

/** POST /api/v1/admin/auth/login  { email, password } */
export async function login(req, res) {
  const { email, password } = req.body
  const admin = await AdminUser.findOne({ email }).select('+password +twoFactorSecret')
  if (!admin) throw INVALID()

  if (admin.isLocked()) {
    throw new ApiError(423, `Too many failed attempts. Try again after ${LOCK_MINUTES} minutes.`, { code: 'ACCOUNT_LOCKED' })
  }
  if (!(await admin.comparePassword(password))) {
    admin.failedLogins += 1
    if (admin.failedLogins >= MAX_FAILED) {
      admin.lockedUntil = new Date(Date.now() + LOCK_MINUTES * 60 * 1000)
      admin.failedLogins = 0
      await audit(req, { action: 'auth.locked', entity: 'AdminUser', entityId: admin._id, actor: admin })
    }
    await admin.save()
    throw INVALID()
  }
  if (admin.status !== 'active') throw new ApiError(403, 'This account is disabled', { code: 'ADMIN_DISABLED' })

  if (admin.twoFactorEnabled) {
    return res.json({ success: true, data: { twoFactorRequired: true, ticket: signTwoFactorTicket(admin._id) } })
  }
  return completeSignIn(req, res, admin)
}

/** POST /api/v1/admin/auth/2fa/verify  { ticket, code } */
export async function verifyTwoFactor(req, res) {
  const adminId = verifyTwoFactorTicket(req.body.ticket)
  const admin = await AdminUser.findById(adminId).select('+twoFactorSecret')
  if (!admin || admin.status !== 'active' || !admin.twoFactorEnabled) throw INVALID()
  if (admin.isLocked()) throw new ApiError(423, 'Account temporarily locked', { code: 'ACCOUNT_LOCKED' })

  if (!verifyTotp(decrypt(admin.twoFactorSecret), req.body.code)) {
    admin.failedLogins += 1
    if (admin.failedLogins >= MAX_FAILED) {
      admin.lockedUntil = new Date(Date.now() + LOCK_MINUTES * 60 * 1000)
      admin.failedLogins = 0
    }
    await admin.save()
    throw new ApiError(401, 'That code is not correct', { code: 'TWO_FACTOR_INVALID', fieldErrors: { code: 'Incorrect code' } })
  }
  return completeSignIn(req, res, admin)
}

/** POST /api/v1/admin/auth/refresh  (refresh cookie) */
export async function refresh(req, res) {
  try {
    const result = await rotateRefreshToken(req.cookies?.[ADMIN_REFRESH_COOKIE], 'admin', req)
    const admin = await AdminUser.findById(result.subject)
    if (!admin || admin.status !== 'active') throw new ApiError(401, 'Session expired', { code: 'ADMIN_DISABLED' })
    setAdminCookies(res, result)
    res.json({ success: true })
  } catch (err) {
    clearAdminCookies(res)
    throw err
  }
}

/** POST /api/v1/admin/auth/logout */
export async function logout(req, res) {
  await revokeRefreshToken(req.cookies?.[ADMIN_REFRESH_COOKIE])
  clearAdminCookies(res)
  res.json({ success: true, message: 'Signed out' })
}

/** GET /api/v1/admin/auth/me */
export async function me(req, res) {
  res.json({ success: true, data: { admin: req.admin.toPublic() } })
}

/** PATCH /api/v1/admin/auth/me  { name, phone } */
export async function updateMe(req, res) {
  const before = req.admin.toPublic()
  req.admin.name = req.body.name
  req.admin.phone = req.body.phone
  await req.admin.save()
  await audit(req, { action: 'profile.update', entity: 'AdminUser', entityId: req.admin._id, before, after: req.admin.toPublic() })
  res.json({ success: true, data: { admin: req.admin.toPublic() } })
}

/** POST /api/v1/admin/auth/change-password  { currentPassword, newPassword } */
export async function changePassword(req, res) {
  const admin = await AdminUser.findById(req.admin._id).select('+password')
  if (!(await admin.comparePassword(req.body.currentPassword))) {
    throw ApiError.validation('Please correct the highlighted fields.', { currentPassword: 'Current password is incorrect' })
  }
  admin.password = req.body.newPassword
  await admin.save()
  await revokeAllFor('admin', admin._id)
  await audit(req, { action: 'auth.password_change', entity: 'AdminUser', entityId: admin._id })

  // Keep this browser signed in with fresh tokens; every other session is gone.
  const tokens = await issueTokens({ subjectType: 'admin', subject: admin._id, app: 'admin', req })
  setAdminCookies(res, tokens)
  res.json({ success: true, message: 'Password changed. Other sessions were signed out.' })
}

/** POST /api/v1/admin/auth/forgot-password  { email } — always answers the same, so emails can't be probed. */
export async function forgotPassword(req, res) {
  const admin = await AdminUser.findOne({ email: req.body.email, status: 'active' })
  if (admin) {
    const token = randomToken(32)
    admin.resetTokenHash = sha256(token)
    admin.resetTokenExpires = new Date(Date.now() + 30 * 60 * 1000)
    await admin.save()

    const link = `${env.auth.adminUrl}/reset-password?token=${encodeURIComponent(token)}`
    await sendMail({
      to: admin.email,
      subject: 'Reset your Lifeline 360 admin password',
      text: `Hi ${admin.name},\n\nReset your password with this link (valid for 30 minutes):\n${link}\n\nIf you did not ask for this, ignore this email.`,
      html: `<p>Hi ${escapeHtml(admin.name)},</p><p><a href="${escapeHtml(link)}">Reset your password</a> (valid for 30 minutes).</p><p>If you did not ask for this, ignore this email.</p>`,
    }).catch((err) => console.error('[admin] reset email failed', err.message))
    await audit(req, { action: 'auth.password_reset_requested', entity: 'AdminUser', entityId: admin._id, actor: admin })
  }
  res.json({ success: true, message: 'If that email belongs to an admin, a reset link is on its way.' })
}

/** POST /api/v1/admin/auth/reset-password  { token, password } */
export async function resetPassword(req, res) {
  const admin = await AdminUser.findOne({
    resetTokenHash: sha256(req.body.token),
    resetTokenExpires: { $gt: new Date() },
  }).select('+resetTokenHash +resetTokenExpires')
  if (!admin) throw new ApiError(400, 'This reset link is invalid or has expired.', { code: 'RESET_INVALID' })

  admin.password = req.body.password
  admin.resetTokenHash = undefined
  admin.resetTokenExpires = undefined
  admin.failedLogins = 0
  admin.lockedUntil = undefined
  await admin.save()
  await revokeAllFor('admin', admin._id)
  await audit(req, { action: 'auth.password_reset', entity: 'AdminUser', entityId: admin._id, actor: admin })
  res.json({ success: true, message: 'Password updated. You can sign in now.' })
}

/** POST /api/v1/admin/auth/2fa/setup — returns a new secret; not active until confirmed. */
export async function setupTwoFactor(req, res) {
  const secret = generateBase32Secret()
  const admin = await AdminUser.findById(req.admin._id)
  admin.twoFactorSecret = encrypt(secret)
  admin.twoFactorEnabled = false
  await admin.save()
  res.json({ success: true, data: { secret, otpauthUrl: totpUri({ secret, account: admin.email }) } })
}

/** POST /api/v1/admin/auth/2fa/enable  { code } */
export async function enableTwoFactor(req, res) {
  const admin = await AdminUser.findById(req.admin._id).select('+twoFactorSecret')
  if (!admin.twoFactorSecret || !verifyTotp(decrypt(admin.twoFactorSecret), req.body.code)) {
    throw ApiError.validation('Please correct the highlighted fields.', { code: 'Incorrect code' })
  }
  admin.twoFactorEnabled = true
  await admin.save()
  await audit(req, { action: 'auth.2fa_enabled', entity: 'AdminUser', entityId: admin._id })
  res.json({ success: true, message: 'Two-step sign-in is on' })
}

/** POST /api/v1/admin/auth/2fa/disable  { code } */
export async function disableTwoFactor(req, res) {
  const admin = await AdminUser.findById(req.admin._id).select('+twoFactorSecret')
  if (!admin.twoFactorEnabled || !verifyTotp(decrypt(admin.twoFactorSecret), req.body.code)) {
    throw ApiError.validation('Please correct the highlighted fields.', { code: 'Incorrect code' })
  }
  admin.twoFactorEnabled = false
  admin.twoFactorSecret = undefined
  await admin.save()
  await audit(req, { action: 'auth.2fa_disabled', entity: 'AdminUser', entityId: admin._id })
  res.json({ success: true, message: 'Two-step sign-in is off' })
}
