import { api, unwrap } from './apiClient'

/** One object per admin section. Later phases add theirs here. */

export const authApi = {
  login: (body) => unwrap(api.post('/auth/login', body)),
  verifyTwoFactor: (body) => unwrap(api.post('/auth/2fa/verify', body)),
  logout: () => unwrap(api.post('/auth/logout')),
  me: () => unwrap(api.get('/auth/me')),
  updateMe: (body) => unwrap(api.patch('/auth/me', body)),
  changePassword: (body) => unwrap(api.post('/auth/change-password', body)),
  forgotPassword: (body) => unwrap(api.post('/auth/forgot-password', body)),
  resetPassword: (body) => unwrap(api.post('/auth/reset-password', body)),
  setupTwoFactor: () => unwrap(api.post('/auth/2fa/setup')),
  enableTwoFactor: (body) => unwrap(api.post('/auth/2fa/enable', body)),
  disableTwoFactor: (body) => unwrap(api.post('/auth/2fa/disable', body)),
}

export const dashboardApi = {
  summary: () => unwrap(api.get('/dashboard')),
}

export const staffApi = {
  list: (params) => unwrap(api.get('/staff', { params })),
  create: (body) => unwrap(api.post('/staff', body)),
  update: (id, body) => unwrap(api.patch(`/staff/${id}`, body)),
  remove: (id) => unwrap(api.delete(`/staff/${id}`)),
}

export const rolesApi = {
  permissions: () => unwrap(api.get('/roles/permissions')),
  list: () => unwrap(api.get('/roles')),
  create: (body) => unwrap(api.post('/roles', body)),
  update: (id, body) => unwrap(api.put(`/roles/${id}`, body)),
  remove: (id) => unwrap(api.delete(`/roles/${id}`)),
}

export const usersApi = {
  list: (params) => unwrap(api.get('/users', { params })),
  setStatus: (id, body) => unwrap(api.patch(`/users/${id}/status`, body)),
}

export const auditApi = {
  list: (params) => unwrap(api.get('/audit-logs', { params })),
}

/* ------------------------------------------------------------ Phase 2 */

export const settingsApi = {
  get: () => unwrap(api.get('/settings')),
  update: (values) => unwrap(api.patch('/settings', { values })),
}

/** Same shape for every content resource: zones, banners, faqs, legal-pages. */
const resource = (path) => ({
  list: (params) => unwrap(api.get(path, { params })),
  create: (body) => unwrap(api.post(path, body)),
  update: (id, body) => unwrap(api.put(`${path}/${id}`, body)),
  remove: (id) => unwrap(api.delete(`${path}/${id}`)),
})

export const zonesApi = resource('/zones')
export const bannersApi = resource('/banners')
export const faqsApi = resource('/faqs')
export const legalApi = resource('/legal-pages')

export const mediaApi = {
  upload: (file) => {
    const body = new FormData()
    body.append('file', file)
    return unwrap(api.post('/media', body))
  },
}

export const enquiriesApi = {
  list: (params) => unwrap(api.get('/enquiries', { params })),
  update: (id, body) => unwrap(api.patch(`/enquiries/${id}`, body)),
}

/* ------------------------------------------------------------ Phase 3 */

/** Catalogue lists by key: doctors, medicines, lab-tests, hospitals, … (see backend config/catalogRegistry.js). */
export const catalogApi = (key) => resource(`/catalog/${key}`)
export const catalogMediaApi = {
  upload: (file) => {
    const body = new FormData()
    body.append('file', file)
    return unwrap(api.post('/catalog-media', body))
  },
}

/* ------------------------------------------------------------ Phase 4 */

export const partnersApi = {
  list: (params) => unwrap(api.get('/partners', { params })),
  get: (id) => unwrap(api.get(`/partners/${id}`)),
  review: (id, body) => unwrap(api.post(`/partners/${id}/review`, body)),
  reviewDocument: (id, type, body) => unwrap(api.post(`/partners/${id}/documents/${type}/review`, body)),
  /** KYC files are served same-origin with the admin cookie. */
  fileUrl: (fileId) => `${api.defaults.baseURL}/files/${fileId}`,
}
export const kycDocTypesApi = resource('/kyc-doc-types')

/* ------------------------------------------------------------ Phase 5 */

export const operationsApi = {
  live: () => unwrap(api.get('/operations/live')),
  list: (params) => unwrap(api.get('/bookings/ambulance', { params })),
  get: (id) => unwrap(api.get(`/bookings/ambulance/${id}`)),
  assign: (id, driverId) => unwrap(api.post(`/bookings/ambulance/${id}/assign`, { driverId })),
  cancel: (id, reason) => unwrap(api.post(`/bookings/ambulance/${id}/cancel`, { reason })),
}
