import crypto from 'node:crypto'
import { env } from '../config/env.js'

/**
 * Short-lived signed links for private files a phone needs to open outside the
 * app (a PDF report in the system viewer can't send an Authorization header).
 * The token names one file and expires; nothing else is granted.
 */
const sign = (data) => crypto.createHmac('sha256', `${env.auth.accessSecret}:files`).update(data).digest('base64url')

export function makeFileToken(fileId, ttlSeconds = 600) {
  const data = `${fileId}.${Math.floor(Date.now() / 1000) + ttlSeconds}`
  return `${data}.${sign(data)}`
}

/** Returns the file id if the token is valid and not expired, else null. */
export function readFileToken(token = '') {
  const [fileId, exp, sig] = String(token).split('.')
  if (!fileId || !exp || !sig) return null
  const expected = sign(`${fileId}.${exp}`)
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null
  if (Number(exp) < Date.now() / 1000) return null
  return fileId
}
