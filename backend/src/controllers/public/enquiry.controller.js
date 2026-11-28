import Enquiry, { ENQUIRY_KINDS } from '../../models/content/Enquiry.js'
import { ENQUIRY_SCHEMAS } from '../../validation/contentSchemas.js'
import { getSetting } from '../../services/settings.service.js'
import { sendMail } from '../../services/mail.service.js'
import { escapeHtml } from '../../utils/html.js'
import { ApiError } from '../../utils/ApiError.js'

const TITLES = {
  contact: 'New contact message',
  partner: 'New partner registration',
  ambulance: 'New ambulance request (website)',
  blood: 'New blood request (website)',
}

/** Replies the website shows on success — mirror the tone of the preview messages. */
const REPLIES = {
  contact: (d) => `Thank you, ${d.name.split(' ')[0]}. Your message has reached the Lifeline 360 care team and we will get back to you soon.`,
  partner: (d) => `Thank you, ${d.name.split(' ')[0]}. Our partner team will contact you about verification.`,
  ambulance: (d) => `Thank you, ${d.patientName.split(' ')[0]}. Our team has your request and will call ${d.phone} right away. In a life-threatening emergency, also call 112.`,
  blood: (d) => `Thank you, ${d.patientName.split(' ')[0]}. Your request for ${d.units} ${d.units === '1' ? 'unit' : 'units'} of ${d.bloodGroup} has reached our team and we will call you shortly.`,
}

/**
 * POST /api/v1/public/enquiries/:kind  (contact | partner | ambulance | blood)
 * Runs after the honeypot/timing/captcha/rate-limit middleware. Stores the
 * submission in MongoDB, then emails the team (an email failure never loses it).
 */
export async function submitEnquiry(req, res) {
  const { kind } = req.params
  if (!ENQUIRY_KINDS.includes(kind)) throw new ApiError(404, 'Not found')
  if ((await getSetting('enquiry.formsOpen')) === false) {
    throw new ApiError(503, 'Online forms are paused right now. Please call us instead.', { code: 'FORMS_CLOSED' })
  }

  const parsed = ENQUIRY_SCHEMAS[kind].safeParse(req.body)
  if (!parsed.success) {
    const fieldErrors = {}
    for (const issue of parsed.error.issues) {
      const key = issue.path.join('.') || '_form'
      fieldErrors[key] ??= issue.message
    }
    throw ApiError.validation('Please correct the highlighted fields.', fieldErrors)
  }
  const { website, formStartedAt, ...data } = parsed.data

  const enquiry = await Enquiry.create({
    kind,
    name: data.name || data.patientName || '',
    phone: data.phone || '',
    email: data.email || '',
    data,
    ip: req.ip,
    userAgent: req.get('user-agent')?.slice(0, 300),
  })

  notifyTeam(kind, enquiry).catch((err) => console.error('[enquiry] email failed', err.message))
  res.status(201).json({ success: true, message: REPLIES[kind](data), data: { id: enquiry._id } })
}

async function notifyTeam(kind, enquiry) {
  const configured = String((await getSetting('enquiry.notifyEmails')) || '')
    .split(/[\n,]/)
    .map((e) => e.trim())
    .filter(Boolean)
  const rows = Object.entries(enquiry.data)
    .map(([k, v]) => [k, String(v)])
    .filter(([, v]) => v)
  await sendMail({
    ...(configured.length ? { to: configured } : {}),
    replyTo: enquiry.email || undefined,
    subject: `${TITLES[kind]} — ${enquiry.name}`,
    text: `${TITLES[kind]}\n\n${rows.map(([k, v]) => `${k}: ${v}`).join('\n')}\n\nOpen the admin panel → Enquiries to follow up.`,
    html: `<h2>${escapeHtml(TITLES[kind])}</h2><table>${rows
      .map(([k, v]) => `<tr><td style="padding:4px 12px 4px 0;color:#607089">${escapeHtml(k)}</td><td>${escapeHtml(v)}</td></tr>`)
      .join('')}</table><p>Open the admin panel → Enquiries to follow up.</p>`,
  })
}
