import { env } from '@/config/env'

/**
 * Laboratory panel API client. Labs sign in with phone + OTP (app "lab"), like
 * the mobile apps, so this keeps an access + refresh token pair in localStorage
 * and refreshes once (shared) when the access token expires.
 */

const BASE = env.apiUrl
const SESSION_KEY = 'll.lab.session.v1'

export class ApiError extends Error {
  constructor(message, status, code, fieldErrors, data) {
    super(message)
    this.status = status
    this.code = code
    this.fieldErrors = fieldErrors || {}
    this.data = data
  }
}

let session = (() => {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null')
  } catch {
    return null
  }
})()
let refreshing = null
let onExpired = () => {}

export const getSession = () => session
export const setExpiredHandler = (fn) => {
  onExpired = fn
}
export function saveSession(next) {
  session = next
  if (next) localStorage.setItem(SESSION_KEY, JSON.stringify(next))
  else localStorage.removeItem(SESSION_KEY)
}

async function raw(method, path, { body, form, token } = {}) {
  const headers = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`
  let res
  try {
    res = await fetch(BASE + path, { method, headers, body: form ?? (body !== undefined ? JSON.stringify(body) : undefined) })
  } catch {
    throw new ApiError('Can’t reach Lifeline 360. Check your internet connection and try again.', 0, 'NETWORK')
  }
  const json = await res.json().catch(() => ({}))
  if (!res.ok || json.success === false) {
    throw new ApiError(json.message || 'Something went wrong. Please try again.', res.status, json.code, json.fieldErrors, json)
  }
  return json
}

async function refresh() {
  if (!session?.refreshToken) return false
  refreshing ??= raw('POST', '/auth/refresh', { body: { refreshToken: session.refreshToken } })
    .then((r) => {
      saveSession({ ...session, accessToken: r.data.accessToken, refreshToken: r.data.refreshToken })
      return true
    })
    .catch(() => false)
    .finally(() => {
      refreshing = null
    })
  return refreshing
}

/** Signed-in call: retries once after refreshing an expired token. Returns { data, meta }. */
export async function call(method, path, opts = {}) {
  if (!session) throw new ApiError('Please sign in again.', 401, 'NO_SESSION')
  try {
    return await raw(method, path, { ...opts, token: session.accessToken })
  } catch (err) {
    if (err.status !== 401) throw err
    if (await refresh()) return raw(method, path, { ...opts, token: session.accessToken })
    saveSession(null)
    onExpired()
    throw err
  }
}

const data = (p) => p.then((r) => r.data)
const qs = (params = {}) => {
  const s = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v != null)).toString()
  return s ? `?${s}` : ''
}

/** A private file behind the bearer token, opened as a blob URL. */
async function blobUrl(path) {
  const go = () => fetch(BASE + path, { headers: { Authorization: `Bearer ${session?.accessToken}` } })
  let res = await go()
  if (res.status === 401 && (await refresh())) res = await go()
  if (!res.ok) throw new ApiError('Couldn’t open the file', res.status)
  return URL.createObjectURL(await res.blob())
}

export const authApi = {
  sendOtp: (phone) => raw('POST', '/auth/otp/send', { body: { phone, app: 'lab' } }).then((r) => r.data),
  verifyOtp: (phone, code) => raw('POST', '/auth/otp/verify', { body: { phone, code, app: 'lab' } }).then((r) => r.data),
  logout: () => (session ? raw('POST', '/auth/logout', { body: { refreshToken: session.refreshToken }, token: session.accessToken }).catch(() => null) : null),
  me: () => data(call('GET', '/auth/me')),
}

/** Registration + KYC + bank: the shared partner endpoints. */
export const partnerApi = {
  me: () => data(call('GET', '/partner/me')),
  saveProfile: (body) => data(call('PUT', '/partner/profile', { body })),
  /** Half-filled registration form (only while registering; the full save above completes it). */
  saveDraft: (body) => data(call('PUT', '/partner/profile/draft', { body })),
  saveBank: (body) => data(call('PUT', '/partner/bank', { body })),
  uploadDocument: (type, { file, number, expiryDate }) => {
    const form = new FormData()
    if (file) form.append('file', file, file.name)
    if (number) form.append('number', number)
    if (expiryDate) form.append('expiryDate', expiryDate)
    return data(call('POST', `/partner/documents/${encodeURIComponent(type)}`, { form }))
  },
  submit: () => data(call('POST', '/partner/submit')),
  fileUrl: (id) => blobUrl(`/partner/files/${id}`),
}

export const labApi = {
  dashboard: () => data(call('GET', '/lab/dashboard')),
  categories: () => data(call('GET', '/lab/categories')),

  tests: (params) => data(call('GET', `/lab/tests${qs(params)}`)),
  createTest: (body) => data(call('POST', '/lab/tests', { body })),
  updateTest: (id, body) => data(call('PUT', `/lab/tests/${id}`, { body })),
  setTestActive: (id, active) => data(call('PATCH', `/lab/tests/${id}`, { body: { active } })),
  deleteTest: (id) => call('DELETE', `/lab/tests/${id}`),

  collectors: (date) => data(call('GET', `/lab/collectors${qs({ date })}`)),
  addCollector: (body) => data(call('POST', '/lab/collectors', { body })),
  updateCollector: (id, body) => data(call('PUT', `/lab/collectors/${id}`, { body })),
  removeCollector: (id) => call('DELETE', `/lab/collectors/${id}`),

  slots: (date) => data(call('GET', `/lab/slots${qs({ date })}`)),
  schedule: (date) => data(call('GET', `/lab/schedule${qs({ date })}`)),

  bookings: (params) => call('GET', `/lab/bookings${qs(params)}`),
  booking: (id) => data(call('GET', `/lab/bookings/${id}`)),
  assign: (id, collectorId) => data(call('POST', `/lab/bookings/${id}/assign`, { body: { collectorId } })),
  collected: (id) => data(call('POST', `/lab/bookings/${id}/collected`)),
  processing: (id) => data(call('POST', `/lab/bookings/${id}/processing`)),
  cash: (id) => data(call('POST', `/lab/bookings/${id}/cash`)),
  reschedule: (id, body) => data(call('POST', `/lab/bookings/${id}/reschedule`, { body })),
  cancel: (id, reason) => data(call('POST', `/lab/bookings/${id}/cancel`, { body: { reason } })),
  uploadReport: (id, file, note) => {
    const form = new FormData()
    if (file) form.append('file', file, file.name)
    if (note) form.append('note', note)
    return data(call('POST', `/lab/bookings/${id}/report`, { form }))
  },
  reportUrl: (id) => blobUrl(`/lab/bookings/${id}/report`),

  reports: (params) => call('GET', `/lab/reports${qs(params)}`),
  patients: (search) => data(call('GET', `/lab/patients${qs({ search })}`)),
  transactions: () => data(call('GET', '/lab/transactions')),
}

export const inboxApi = {
  list: (before) => call('GET', `/me/notifications${before ? `?before=${encodeURIComponent(before)}` : ''}`),
  markRead: (ids) => call('POST', '/me/notifications/read', { body: ids ? { ids } : {} }),
}

export const supportApi = {
  tickets: () => data(call('GET', '/me/support/tickets')),
  create: (body) => data(call('POST', '/me/support/tickets', { body })),
}

export const publicApi = {
  bootstrap: () => raw('GET', '/public/bootstrap?app=web').then((r) => r.data),
}
