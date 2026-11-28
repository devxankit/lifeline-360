import { env, isProduction } from '../config/env.js'
import { ApiError } from '../utils/ApiError.js'

/**
 * SMS with a pluggable provider, chosen by SMS_PROVIDER (same pattern as mail):
 *   console — prints the message to the server log (default, development)
 *   msg91   — MSG91 OTP API (India, DLT-approved template required)
 *   twilio  — Twilio Messages API
 * Uses global fetch; no SDKs.
 */
export async function sendOtpSms(phone, code) {
  switch (env.sms.provider) {
    case 'msg91':
      return sendViaMsg91(phone, code)
    case 'twilio':
      return sendViaTwilio(phone, `${code} is your Lifeline 360 verification code. It expires in ${Math.round(env.otp.ttlSeconds / 60)} minutes. Do not share it.`)
    default:
      if (isProduction) console.warn('[sms] SMS_PROVIDER=console in production — OTP not delivered')
      console.log(`[sms:console] OTP for ${phone}: ${code}`)
      return { provider: 'console', delivered: false }
  }
}

async function sendViaMsg91(phone, code) {
  const { authKey, otpTemplateId } = env.sms.msg91
  if (!authKey || !otpTemplateId) throw new ApiError(500, 'SMS is not configured', { code: 'SMS_NOT_CONFIGURED' })

  const url = new URL('https://control.msg91.com/api/v5/otp')
  url.searchParams.set('template_id', otpTemplateId)
  url.searchParams.set('mobile', phone.replace(/^\+/, ''))
  url.searchParams.set('otp', code)

  const response = await fetch(url, { method: 'POST', headers: { authkey: authKey, 'Content-Type': 'application/json' } })
  const data = await response.json().catch(() => ({}))
  if (!response.ok || data.type === 'error') {
    console.error('[sms:msg91] send failed', response.status, data.message)
    throw new ApiError(502, 'We could not send the code. Please try again.', { code: 'SMS_FAILED' })
  }
  return { provider: 'msg91', delivered: true }
}

async function sendViaTwilio(phone, body) {
  const { accountSid, authToken, from } = env.sms.twilio
  if (!accountSid || !authToken || !from) throw new ApiError(500, 'SMS is not configured', { code: 'SMS_NOT_CONFIGURED' })

  const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString('base64')}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({ To: phone, From: from, Body: body }),
  })
  if (!response.ok) {
    const data = await response.json().catch(() => ({}))
    console.error('[sms:twilio] send failed', response.status, data.message)
    throw new ApiError(502, 'We could not send the code. Please try again.', { code: 'SMS_FAILED' })
  }
  return { provider: 'twilio', delivered: true }
}
