import { AmbulanceType } from '../../models/catalog/index.js'
import { KycDocType, KycDocument, Partner, PrivateFile } from '../../models/partners/index.js'
import { PROFILE_SCHEMAS, bankSchema, documentFieldsSchema } from '../../validation/partnerSchemas.js'
import {
  blockers,
  documentChecklist,
  getOrCreatePartner,
  partnerOut,
  photoOptional,
  roleForRequest,
  sendPrivateFile,
  storePrivateFile,
} from '../../services/partner.service.js'
import { encrypt } from '../../utils/crypto.js'
import { ApiError } from '../../utils/ApiError.js'

const fieldErrorsOf = (zodError) => {
  const out = {}
  for (const issue of zodError.issues) out[issue.path.join('.') || '_form'] ??= issue.message
  return out
}
const invalid = (fieldErrors) => ApiError.validation('Please correct the highlighted fields.', fieldErrors)

/** Loads (or starts) the signed-in person's partner profile for this app. */
async function current(req) {
  const role = roleForRequest(req)
  return getOrCreatePartner(req.user, role)
}

/** Can the partner still change things that are under review? */
function assertEditable(partner) {
  if (partner.status === 'suspended') throw new ApiError(403, 'Your account is suspended. Contact Lifeline 360 support.', { code: 'SUSPENDED' })
}

async function state(partner) {
  const documents = await documentChecklist(partner)
  return { partner: partnerOut(partner), documents, blockers: blockers(partner, documents) }
}

/** GET /api/v1/partner/me — profile, document checklist and what's still missing. */
export async function me(req, res) {
  res.json({ success: true, data: await state(await current(req)) })
}

/** PUT /api/v1/partner/profile — role-specific details (and the ambulance for drivers). */
export async function updateProfile(req, res) {
  const partner = await current(req)
  assertEditable(partner)
  const parsed = PROFILE_SCHEMAS[partner.role].safeParse(req.body)
  if (!parsed.success) throw invalid(fieldErrorsOf(parsed.error))
  const body = parsed.data

  // Keep the shop's saved GPS position unless a new one is sent.
  if (partner.role === 'vendor' || partner.role === 'caretaker') body.details.location ??= partner.details?.location
  if (partner.role === 'caretaker' && !body.details.services?.length) body.details.services = partner.details?.services ?? []

  if (partner.role === 'driver') {
    // Keep the existing vehicle if this save is only the personal step.
    body.details.vehicle ??= partner.details?.vehicle
    const type = body.details.vehicle?.type
    if (type && !(await AmbulanceType.exists({ code: type, active: true }))) throw invalid({ 'details.vehicle.type': 'Choose an ambulance type from the list' })
  }

  // A change to an approved profile goes back for review only if identity details change.
  const identityChanged = partner.status === 'approved' && (body.displayName !== partner.displayName || JSON.stringify(body.details?.vehicle?.plate) !== JSON.stringify(partner.details?.vehicle?.plate))
  partner.set({ ...body, profileCompleted: true })
  partner.markModified('details')
  if (identityChanged) partner.status = 'pending'
  await partner.save()
  // First profile save also names the account (shown in Admin → App users).
  if (!req.user.name) {
    req.user.name = partner.role === 'vendor' ? body.details.ownerName : body.displayName
    req.user.profileCompleted = true
    await req.user.save()
  }
  res.json({ success: true, data: await state(partner) })
}

/** PUT /api/v1/partner/bank — payout account (only the last 4 digits are ever shown again). */
export async function updateBank(req, res) {
  const partner = await current(req)
  assertEditable(partner)
  const parsed = bankSchema.safeParse(req.body)
  if (!parsed.success) throw invalid(fieldErrorsOf(parsed.error))
  const { accountNumber, ...rest } = parsed.data
  partner.bank = { ...rest, last4: accountNumber.slice(-4), accountEnc: encrypt(accountNumber) }
  await partner.save()
  res.json({ success: true, data: await state(partner) })
}

/** POST /api/v1/partner/documents/:type — multipart { file, number?, expiryDate? }. Replaces any earlier upload. */
export async function uploadDocument(req, res) {
  const partner = await current(req)
  assertEditable(partner)
  const type = await KycDocType.findOne({ role: partner.role, code: req.params.type, active: true }).lean()
  if (!type) throw new ApiError(404, 'Unknown document type')

  const parsed = documentFieldsSchema.safeParse(req.body || {})
  if (!parsed.success) throw invalid(fieldErrorsOf(parsed.error))
  const { number, expiryDate } = parsed.data
  if (type.numberLabel && !number) throw invalid({ number: `Enter the ${type.numberLabel.toLowerCase()}` })
  if (type.needsExpiry && !expiryDate) throw invalid({ expiryDate: 'Enter the expiry date' })
  if (expiryDate && expiryDate <= new Date().toISOString().slice(0, 10)) throw invalid({ expiryDate: 'This document has expired' })

  // No photo is fine where the type allows it; the new upload then replaces any earlier photo too.
  const file = req.file || !photoOptional(type) ? await storePrivateFile(req.file, req.user._id) : null
  const previous = await KycDocument.findOne({ partner: partner._id, type: type.code })
  await KycDocument.findOneAndUpdate(
    { partner: partner._id, type: type.code },
    { number, expiryDate, file: file?._id ?? null, status: 'pending', rejectionReason: '', reviewedBy: null, reviewedAt: null },
    { upsert: true }
  )
  if (previous?.file) await PrivateFile.deleteOne({ _id: previous.file })

  // An approved partner re-uploading a required document goes back into review.
  if (partner.status === 'approved' && type.required) {
    partner.status = 'pending'
    partner.submittedAt = new Date()
    await partner.save()
  }
  res.status(201).json({ success: true, data: await state(partner) })
}

/** POST /api/v1/partner/submit — send the application to the admin KYC queue. */
export async function submit(req, res) {
  const partner = await current(req)
  assertEditable(partner)
  if (partner.status === 'approved') throw new ApiError(400, 'You are already verified', { code: 'ALREADY_APPROVED' })
  const documents = await documentChecklist(partner)
  const missing = blockers(partner, documents)
  if (missing.length) throw new ApiError(422, missing[0], { code: 'INCOMPLETE', fieldErrors: { _form: missing.join('\n') } })
  partner.status = 'pending'
  partner.submittedAt = new Date()
  partner.rejectionReason = ''
  await partner.save()
  res.json({ success: true, data: { partner: partnerOut(partner), documents, blockers: [] } })
}

/** GET /api/v1/partner/files/:id — the partner's own uploads only. */
export async function file(req, res) {
  await sendPrivateFile(res, req.params.id, { owner: req.user._id })
}
