import jwt from 'jsonwebtoken'
import { env, isProduction } from '../config/env.js'
import RefreshToken from '../models/auth/RefreshToken.js'
import { ApiError } from '../utils/ApiError.js'
import { randomToken, sha256 } from '../utils/crypto.js'

const DAY_MS = 24 * 60 * 60 * 1000

/**
 * Access token: short-lived JWT. `typ` keeps app tokens and admin tokens from
 * ever being accepted in each other's place.
 */
export function signAccessToken({ subjectType, subject, app, account }) {
  return jwt.sign({ typ: subjectType, app, ...(account ? { acct: account } : {}) }, env.auth.accessSecret, {
    subject: String(subject),
    expiresIn: env.auth.accessTtl,
  })
}

export function verifyAccessToken(token, expectedType) {
  let payload
  try {
    payload = jwt.verify(token, env.auth.accessSecret)
  } catch (err) {
    const expired = err.name === 'TokenExpiredError'
    throw new ApiError(401, expired ? 'Session expired' : 'Invalid session', { code: expired ? 'TOKEN_EXPIRED' : 'INVALID_TOKEN' })
  }
  if (payload.typ !== expectedType) throw new ApiError(401, 'Invalid session', { code: 'INVALID_TOKEN' })
  return payload
}

async function createRefreshToken({ subjectType, subject, app, account = '', family, req }) {
  const token = randomToken()
  const days = subjectType === 'admin' ? env.auth.adminRefreshTtlDays : env.auth.refreshTtlDays
  await RefreshToken.create({
    subjectType,
    subject,
    app,
    account,
    tokenHash: sha256(token),
    family: family || randomToken(12),
    expiresAt: new Date(Date.now() + days * DAY_MS),
    userAgent: req?.get?.('user-agent')?.slice(0, 300),
    ip: req?.ip,
  })
  return { token, expiresAt: new Date(Date.now() + days * DAY_MS) }
}

/** Issues a fresh access + refresh pair (sign-in). `account` = the login collection (app users only). */
export async function issueTokens({ subjectType, subject, app, account, req }) {
  const refresh = await createRefreshToken({ subjectType, subject, app, account, req })
  return {
    accessToken: signAccessToken({ subjectType, subject, app, account }),
    refreshToken: refresh.token,
    refreshExpiresAt: refresh.expiresAt,
  }
}

/**
 * Rotates a refresh token. Reuse of an already-rotated token revokes the
 * whole family, logging out whoever holds a stolen copy.
 */
export async function rotateRefreshToken(rawToken, expectedType, req) {
  if (!rawToken) throw new ApiError(401, 'Session expired', { code: 'REFRESH_MISSING' })
  const stored = await RefreshToken.findOne({ tokenHash: sha256(rawToken) })

  if (!stored || stored.subjectType !== expectedType) {
    throw new ApiError(401, 'Session expired', { code: 'REFRESH_INVALID' })
  }
  if (stored.revokedAt) {
    await RefreshToken.updateMany({ family: stored.family, revokedAt: null }, { revokedAt: new Date() })
    throw new ApiError(401, 'Session expired', { code: 'REFRESH_REUSED' })
  }
  if (stored.expiresAt < new Date()) throw new ApiError(401, 'Session expired', { code: 'REFRESH_EXPIRED' })

  const next = await createRefreshToken({
    subjectType: stored.subjectType,
    subject: stored.subject,
    app: stored.app,
    account: stored.account,
    family: stored.family,
    req,
  })
  stored.revokedAt = new Date()
  stored.replacedBy = sha256(next.token)
  await stored.save()

  return {
    subject: stored.subject,
    app: stored.app,
    account: stored.account,
    accessToken: signAccessToken({ subjectType: stored.subjectType, subject: stored.subject, app: stored.app, account: stored.account }),
    refreshToken: next.token,
    refreshExpiresAt: next.expiresAt,
  }
}

export async function revokeRefreshToken(rawToken) {
  if (!rawToken) return
  await RefreshToken.updateOne({ tokenHash: sha256(rawToken), revokedAt: null }, { revokedAt: new Date() })
}

/** Revokes every session of a subject; for app users pass `account` to limit it to one login. */
export async function revokeAllFor(subjectType, subject, account) {
  await RefreshToken.updateMany({ subjectType, subject, revokedAt: null, ...(account ? { account } : {}) }, { revokedAt: new Date() })
}

/* ----------------------------------------------------- admin cookies (web) */

export const ADMIN_ACCESS_COOKIE = 'll_admin_at'
export const ADMIN_REFRESH_COOKIE = 'll_admin_rt'

const baseCookie = {
  httpOnly: true,
  secure: isProduction,
  sameSite: 'strict',
  domain: env.auth.cookieDomain,
}

export function setAdminCookies(res, { accessToken, refreshToken, refreshExpiresAt }) {
  res.cookie(ADMIN_ACCESS_COOKIE, accessToken, { ...baseCookie, path: '/api', maxAge: 15 * 60 * 1000 })
  res.cookie(ADMIN_REFRESH_COOKIE, refreshToken, { ...baseCookie, path: '/api/v1/admin/auth', expires: refreshExpiresAt })
}

export function clearAdminCookies(res) {
  res.clearCookie(ADMIN_ACCESS_COOKIE, { ...baseCookie, path: '/api' })
  res.clearCookie(ADMIN_REFRESH_COOKIE, { ...baseCookie, path: '/api/v1/admin/auth' })
}

/** Short-lived token proving the password step passed, used for the 2FA step. */
export function signTwoFactorTicket(adminId) {
  return jwt.sign({ typ: '2fa' }, env.auth.accessSecret, { subject: String(adminId), expiresIn: '5m' })
}

export function verifyTwoFactorTicket(ticket) {
  try {
    const payload = jwt.verify(ticket, env.auth.accessSecret)
    if (payload.typ !== '2fa') throw new Error('wrong type')
    return payload.sub
  } catch {
    throw new ApiError(401, 'Your sign-in took too long. Please start again.', { code: 'TWO_FACTOR_EXPIRED' })
  }
}
