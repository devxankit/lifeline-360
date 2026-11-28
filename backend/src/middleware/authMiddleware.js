import { ApiError } from '../utils/ApiError.js'
import User from '../models/auth/User.js'
import AdminUser from '../models/auth/AdminUser.js'
import { ADMIN_ACCESS_COOKIE, verifyAccessToken } from '../services/token.service.js'

const bearer = (req) => {
  const header = req.get('authorization') || ''
  return header.startsWith('Bearer ') ? header.slice(7).trim() : null
}

/** Mobile-app users: `Authorization: Bearer <accessToken>`. Sets req.user and req.app. */
export async function protect(req, res, next) {
  const token = bearer(req)
  if (!token) throw new ApiError(401, 'Please sign in', { code: 'UNAUTHORIZED' })

  const payload = verifyAccessToken(token, 'user')
  const user = await User.findById(payload.sub)
  if (!user || user.status === 'deleted') throw new ApiError(401, 'Account not found', { code: 'USER_NOT_FOUND' })
  if (user.status === 'blocked') throw new ApiError(403, 'Your account has been blocked. Contact support.', { code: 'ACCOUNT_BLOCKED' })

  req.user = user
  req.clientApp = payload.app
  next()
}

/** Requires the signed-in app user to hold at least one of the roles. Use after protect. */
export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.some((role) => req.user.roles.includes(role))) {
      throw new ApiError(403, 'You do not have access to this', { code: 'FORBIDDEN' })
    }
    next()
  }
}

/**
 * Admin staff: httpOnly cookie (panel) or Bearer (scripts/Postman).
 * Cookie requests must also carry `X-Requested-With: XMLHttpRequest`, which a
 * cross-site form cannot set — a cheap CSRF guard on top of SameSite=Strict.
 */
export async function protectAdmin(req, res, next) {
  let token = bearer(req)
  if (!token) {
    token = req.cookies?.[ADMIN_ACCESS_COOKIE]
    if (token && req.method !== 'GET' && req.get('x-requested-with') !== 'XMLHttpRequest') {
      throw new ApiError(403, 'Request blocked', { code: 'CSRF_BLOCKED' })
    }
  }
  if (!token) throw new ApiError(401, 'Please sign in', { code: 'UNAUTHORIZED' })

  const payload = verifyAccessToken(token, 'admin')
  const admin = await AdminUser.findById(payload.sub).populate('role')
  if (!admin || admin.status !== 'active') throw new ApiError(401, 'Account disabled', { code: 'ADMIN_DISABLED' })
  if (admin.passwordChangedAt && admin.passwordChangedAt.getTime() / 1000 > payload.iat + 1) {
    throw new ApiError(401, 'Password changed. Please sign in again.', { code: 'TOKEN_STALE' })
  }

  req.admin = admin
  next()
}

export const isSuperAdmin = (admin) => admin?.role?.key === 'super_admin'

export const hasPermission = (admin, permission) =>
  isSuperAdmin(admin) || Boolean(admin?.role?.permissions?.includes(permission))

/** Requires every listed permission. Use after protectAdmin. */
export function requirePermission(...permissions) {
  return (req, res, next) => {
    if (!permissions.every((permission) => hasPermission(req.admin, permission))) {
      throw new ApiError(403, 'You do not have permission to do this', { code: 'FORBIDDEN' })
    }
    next()
  }
}
