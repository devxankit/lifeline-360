import axios from 'axios'
import { env } from '@/config/env'

/**
 * Axios instance for the admin API. Auth lives in httpOnly cookies, so the
 * panel never touches tokens: on a 401 it calls /admin/auth/refresh once (shared
 * by every request that failed at the same moment) and retries.
 */
export const api = axios.create({
  baseURL: `${env.apiUrl}/admin`,
  withCredentials: true,
  headers: { 'X-Requested-With': 'XMLHttpRequest' },
})

let refreshing = null
let onSessionExpired = () => {}

/** AuthContext registers this so an expired session sends the admin to the login page. */
export function setSessionExpiredHandler(handler) {
  onSessionExpired = handler
}

const NO_REFRESH = ['/auth/login', '/auth/refresh', '/auth/2fa/verify', '/auth/forgot-password', '/auth/reset-password']

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const { config, response } = error
    const url = config?.url || ''
    if (response?.status !== 401 || config._retried || NO_REFRESH.some((path) => url.startsWith(path))) {
      throw toApiError(error)
    }

    config._retried = true
    try {
      refreshing ??= api.post('/auth/refresh').finally(() => {
        refreshing = null
      })
      await refreshing
      return api(config)
    } catch {
      onSessionExpired()
      throw toApiError(error)
    }
  }
)

/** Normalises any failure into Error { message, status, code, fieldErrors }. */
export function toApiError(error) {
  if (error?.isApiError) return error
  const data = error?.response?.data || {}
  const err = new Error(
    data.message || (error?.response ? 'Something went wrong. Please try again.' : 'Cannot reach the server. Check your connection.')
  )
  err.isApiError = true
  err.status = error?.response?.status
  err.code = data.code
  err.fieldErrors = data.fieldErrors
  return err
}

/** Unwraps { success, data, meta } so services return what the page needs. */
export const unwrap = (promise) => promise.then((res) => res.data)
