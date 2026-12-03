import { BloodBank } from '../models/catalog/index.js'
import { Partner } from '../models/partners/index.js'

/**
 * Registered blood banks (Blood Bank panel at /blood-bank).
 *
 * A blood bank signs up as a Partner (role blood_bank) and goes through KYC.
 * When an admin approves it, it gets a BloodBank catalogue listing — the same
 * list customers pick from in the User app — linked both ways
 * (Partner.details.bankCode ↔ BloodBank.partner). From then on the bank's
 * profile edits, stock and availability switch update that listing.
 */

export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-']

const hoursText = (d = {}) => (d.open24x7 !== false ? 'Open 24 hours' : `${d.opensAt || '09:00'} – ${d.closesAt || '21:00'}`)

/** What the customer-facing listing shows, from the registration profile. */
function listingFields(partner) {
  const d = partner.details || {}
  return {
    name: partner.displayName,
    city: partner.city,
    area: partner.area,
    address: d.address || '',
    phone: d.phone || '',
    hours: hoursText(d),
    pincode: d.pincode || '',
    serviceRadiusKm: d.serviceRadiusKm || 0,
    components: d.components || [],
    ...(d.location?.lat != null ? { location: { lat: d.location.lat, lng: d.location.lng } } : {}),
    // Hidden from customers while the bank is under re-review or suspended.
    active: partner.status === 'approved',
  }
}

async function newCode() {
  for (let i = 0; i < 10; i++) {
    const code = `bb${Math.floor(10000 + Math.random() * 90000)}`
    if (!(await BloodBank.exists({ code }))) return code
  }
  throw new Error('Could not create a blood bank code')
}

/** On approval: create (or re-link) the bank's catalogue listing. Returns the listing. */
export async function ensureListing(partner) {
  let bank = partner.details?.bankCode ? await BloodBank.findOne({ code: partner.details.bankCode }) : null
  bank ??= await BloodBank.findOne({ partner: partner._id })
  if (!bank) {
    bank = await BloodBank.create({ code: await newCode(), partner: partner._id, accepting: true, stock: Object.fromEntries(BLOOD_GROUPS.map((g) => [g, 0])), ...listingFields(partner) })
  } else {
    bank.set({ ...listingFields(partner), partner: partner._id })
    await bank.save()
  }
  if (partner.details?.bankCode !== bank.code) {
    partner.details = { ...(partner.details || {}), bankCode: bank.code }
    partner.markModified('details')
    await partner.save()
  }
  return bank
}

/** After a profile edit or a status change: keep the listing in step. No-op before the first approval. */
export async function syncListing(partner) {
  if (!partner.details?.bankCode) return null
  return BloodBank.findOneAndUpdate({ code: partner.details.bankCode }, { $set: listingFields(partner) }, { returnDocument: 'after' })
}

/** The app user who runs a bank (for notifications), or null for banks Lifeline staff manage. */
export async function ownerOf(bankCode) {
  const bank = await BloodBank.findOne({ code: bankCode }).select('partner').lean()
  if (!bank?.partner) return null
  const p = await Partner.findById(bank.partner).select('user status').lean()
  return p?.status === 'approved' ? p.user : null
}
