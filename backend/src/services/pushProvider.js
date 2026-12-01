import crypto from 'node:crypto'
import { env } from '../config/env.js'

/**
 * Push notifications through Firebase Cloud Messaging (HTTP v1).
 * PUSH_PROVIDER=none (default: in-app inbox only) | fcm with FCM_PROJECT_ID,
 * FCM_CLIENT_EMAIL and FCM_PRIVATE_KEY from a Firebase service account.
 * No SDK needed: we sign the Google OAuth token ourselves.
 */

let cached = { token: null, exp: 0 }

async function accessToken() {
  if (cached.token && cached.exp > Date.now() + 60000) return cached.token
  const now = Math.floor(Date.now() / 1000)
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
  const unsigned = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({ iss: env.push.clientEmail, scope: 'https://www.googleapis.com/auth/firebase.messaging', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 })}`
  const signature = crypto.createSign('RSA-SHA256').update(unsigned).sign(env.push.privateKey.replace(/\\n/g, '\n'), 'base64url')
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${unsigned}.${signature}` }),
  })
  const data = await res.json()
  if (!res.ok) throw new Error(`FCM auth failed: ${data.error_description || res.status}`)
  cached = { token: data.access_token, exp: Date.now() + data.expires_in * 1000 }
  return cached.token
}

export const pushEnabled = () => env.push.provider === 'fcm' && Boolean(env.push.projectId && env.push.clientEmail && env.push.privateKey)

/** Sends to each token; returns the tokens FCM says are dead (to delete). */
export async function sendPush(tokens, { title, body, data = {} }) {
  if (!pushEnabled() || !tokens.length) return { sent: 0, dead: [] }
  const token = await accessToken()
  const dead = []
  let sent = 0
  await Promise.all(
    tokens.map(async (t) => {
      const res = await fetch(`https://fcm.googleapis.com/v1/projects/${env.push.projectId}/messages:send`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: { token: t, notification: { title, body }, data: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, String(v)])), android: { priority: 'high' } } }),
      })
      if (res.ok) sent++
      else if (res.status === 404 || res.status === 400) dead.push(t)
    })
  )
  return { sent, dead }
}
