import * as Sentry from '@sentry/node'

/**
 * Error monitoring (Phase 11). Off unless SENTRY_DSN is set. Only server
 * faults (5xx) are reported; request bodies, cookies and headers are dropped
 * so no OTPs, tokens or health details leave the server.
 */
export const monitoringEnabled = Boolean(process.env.SENTRY_DSN)

if (monitoringEnabled) {
  Sentry.init({
    dsn: process.env.SENTRY_DSN,
    environment: process.env.NODE_ENV || 'development',
    release: process.env.APP_RELEASE || undefined,
    tracesSampleRate: 0,
    sendDefaultPii: false,
    beforeSend(event) {
      if (event.request) {
        delete event.request.data
        delete event.request.cookies
        delete event.request.headers
        delete event.request.query_string
      }
      return event
    },
  })
}

export function captureError(err, req) {
  if (!monitoringEnabled) return
  Sentry.withScope((scope) => {
    if (req) scope.setTag('route', `${req.method} ${req.route?.path || req.path}`)
    Sentry.captureException(err)
  })
}
