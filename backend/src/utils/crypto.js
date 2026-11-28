import crypto from 'node:crypto'
import { env } from '../config/env.js'

export const sha256 = (value) => crypto.createHash('sha256').update(String(value)).digest('hex')

export const randomToken = (bytes = 48) => crypto.randomBytes(bytes).toString('base64url')

/** Uniform random numeric code, e.g. an OTP. */
export function randomDigits(length) {
  let code = ''
  for (let i = 0; i < length; i += 1) code += crypto.randomInt(0, 10)
  return code
}

/** Constant-time string comparison. */
export function safeEqual(a, b) {
  const left = Buffer.from(String(a))
  const right = Buffer.from(String(b))
  return left.length === right.length && crypto.timingSafeEqual(left, right)
}

/* --------------------------------------------- AES-256-GCM for secrets at rest */

const key = () => crypto.createHash('sha256').update(env.auth.encryptionKey).digest()

export function encrypt(plain) {
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv('aes-256-gcm', key(), iv)
  const data = Buffer.concat([cipher.update(String(plain), 'utf8'), cipher.final()])
  return [iv, cipher.getAuthTag(), data].map((b) => b.toString('base64url')).join('.')
}

export function decrypt(payload) {
  const [iv, tag, data] = String(payload).split('.').map((part) => Buffer.from(part, 'base64url'))
  const decipher = crypto.createDecipheriv('aes-256-gcm', key(), iv)
  decipher.setAuthTag(tag)
  return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8')
}

/* ---------------------------------------------- TOTP (RFC 6238), no dependency */

const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'

export function generateBase32Secret(bytes = 20) {
  const buf = crypto.randomBytes(bytes)
  let bits = ''
  for (const byte of buf) bits += byte.toString(2).padStart(8, '0')
  let out = ''
  for (let i = 0; i + 5 <= bits.length; i += 5) out += BASE32[Number.parseInt(bits.slice(i, i + 5), 2)]
  return out
}

function base32ToBuffer(secret) {
  let bits = ''
  for (const char of secret.replace(/=+$/, '').toUpperCase()) {
    const value = BASE32.indexOf(char)
    if (value === -1) continue
    bits += value.toString(2).padStart(5, '0')
  }
  const bytes = []
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(Number.parseInt(bits.slice(i, i + 8), 2))
  return Buffer.from(bytes)
}

function hotp(secret, counter) {
  const buf = Buffer.alloc(8)
  buf.writeBigUInt64BE(BigInt(counter))
  const hmac = crypto.createHmac('sha1', base32ToBuffer(secret)).update(buf).digest()
  const offset = hmac[hmac.length - 1] & 0xf
  const code = (hmac.readUInt32BE(offset) & 0x7fffffff) % 1_000_000
  return String(code).padStart(6, '0')
}

/** Accepts the current 30-second window and one either side for clock drift. */
export function verifyTotp(secret, token) {
  const counter = Math.floor(Date.now() / 30_000)
  return [-1, 0, 1].some((drift) => safeEqual(hotp(secret, counter + drift), String(token).trim()))
}

export function totpUri({ secret, account, issuer = 'Lifeline 360 Admin' }) {
  const label = encodeURIComponent(`${issuer}:${account}`)
  return `otpauth://totp/${label}?secret=${secret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`
}
