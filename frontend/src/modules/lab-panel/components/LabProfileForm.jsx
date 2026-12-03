import { Field, Toggle } from './ui'
import LocationPicker from '@/components/maps/LocationPicker'

/** Server profile → flat form state. */
export function formFromPartner(p = {}) {
  const d = p.details || {}
  return {
    displayName: p.displayName || '',
    city: p.city || '',
    area: p.area || '',
    ownerName: d.ownerName || '',
    pathologist: d.pathologist || '',
    registrationNo: d.registrationNo || '',
    accreditation: d.accreditation || '',
    gstin: d.gstin || '',
    phone: (d.phone || '').replace(/^\+91/, ''),
    email: d.email || '',
    address: d.address || '',
    pincode: d.pincode || '',
    opensAt: d.opensAt || '07:00',
    closesAt: d.closesAt || '20:00',
    about: d.about || '',
    homeCollection: d.homeCollection ?? true,
    collectionRadiusKm: d.collectionRadiusKm ?? 10,
    slotCapacity: d.slotCapacity ?? 10,
    lat: d.location?.lat ?? '',
    lng: d.location?.lng ?? '',
  }
}

/** Flat form state → PUT /partner/profile body. */
export function bodyFromForm(f) {
  const { displayName, city, area, lat, lng, ...d } = f
  return {
    displayName: displayName.trim(),
    city: city.trim(),
    area: area.trim(),
    details: {
      ...d,
      collectionRadiusKm: Number(d.collectionRadiusKm) || 10,
      slotCapacity: Number(d.slotCapacity) || 10,
      ...(lat !== '' && lng !== '' ? { location: { lat: Number(lat), lng: Number(lng) } } : {}),
    },
  }
}

/** Server field errors ("details.address") → form keys ("address"). */
export const flattenErrors = (fe = {}) => Object.fromEntries(Object.entries(fe).map(([k, v]) => [k.replace(/^details\./, '').replace(/^location\..*/, 'lat'), v]))

export const DETAIL_KEYS = ['displayName', 'ownerName', 'pathologist', 'registrationNo', 'accreditation', 'gstin', 'phone', 'email', 'about']

/** Checks the "who you are" part before moving on (the server checks everything again). */
export function checkDetails(form) {
  const e = {}
  if (!form.displayName.trim()) e.displayName = 'Enter the laboratory’s name'
  if (!form.ownerName.trim()) e.ownerName = 'Enter the owner / director’s name'
  if (!form.pathologist.trim()) e.pathologist = 'Enter the pathologist in charge'
  if (!form.registrationNo.trim()) e.registrationNo = 'Enter the clinical establishment registration number'
  if (!/^(\+91)?\d{10,11}$/.test(form.phone)) e.phone = 'Enter a 10–11 digit phone or landline number'
  return e
}

/**
 * The lab's profile in two parts: `details` (who you are) and `location`
 * (address, hours, home collection). `part="all"` shows both.
 */
export default function LabProfileForm({ form, setForm, errors = {}, part = 'all' }) {
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e?.target ? e.target.value : e }))

  const details = (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field className="sm:col-span-2" label="Laboratory name" required name="displayName" value={form.displayName} onChange={set('displayName')} error={errors.displayName} placeholder="e.g. Prime Diagnostics" />
      <Field label="Owner / director" required name="ownerName" value={form.ownerName} onChange={set('ownerName')} error={errors.ownerName} />
      <Field label="Pathologist in charge" required name="pathologist" value={form.pathologist} onChange={set('pathologist')} error={errors.pathologist} hint="Signs the reports, e.g. Dr A. Rao, MD Pathology" />
      <Field label="Clinical establishment registration no." required name="registrationNo" value={form.registrationNo} onChange={set('registrationNo')} error={errors.registrationNo} hint="Changing it later sends your lab back for review" />
      <Field label="NABL accreditation no." name="accreditation" value={form.accreditation} onChange={set('accreditation')} error={errors.accreditation} placeholder="Optional, e.g. MC-1234" />
      <Field label="Lab phone" required name="phone" inputMode="tel" value={form.phone} onChange={(e) => set('phone')(e.target.value.replace(/[^\d+]/g, '').slice(0, 13))} error={errors.phone} />
      <Field label="Email" type="email" name="email" value={form.email} onChange={set('email')} error={errors.email} placeholder="Optional" />
      <Field label="GSTIN" name="gstin" value={form.gstin} onChange={(e) => set('gstin')(e.target.value.toUpperCase().slice(0, 15))} error={errors.gstin} placeholder="Optional" />
      <Field className="sm:col-span-2" as="textarea" rows={3} label="About the lab" name="about" value={form.about} onChange={set('about')} error={errors.about} placeholder="Optional — shown to patients" />
    </div>
  )

  const location = (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field className="sm:col-span-2" as="textarea" rows={2} label="Full address" required name="address" value={form.address} onChange={set('address')} error={errors.address} />
        <Field label="Area / locality" required name="area" value={form.area} onChange={set('area')} error={errors.area} />
        <Field label="City" required name="city" value={form.city} onChange={set('city')} error={errors.city} />
        <Field label="Pincode" required name="pincode" inputMode="numeric" value={form.pincode} onChange={(e) => set('pincode')(e.target.value.replace(/\D/g, '').slice(0, 6))} error={errors.pincode} />
        <div className="grid grid-cols-2 gap-3">
          <Field label="Opens" type="time" name="opensAt" value={form.opensAt} onChange={set('opensAt')} error={errors.opensAt} />
          <Field label="Closes" type="time" name="closesAt" value={form.closesAt} onChange={set('closesAt')} error={errors.closesAt} />
        </div>
      </div>

      <div className="rounded-2xl border border-ink-100 p-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm font-bold text-ink-900">Home sample collection</p>
            <p className="mt-0.5 text-xs text-ink-500">Patients can book your tests for collection at home. Turn off to pause new bookings.</p>
          </div>
          <Toggle checked={form.homeCollection} onChange={set('homeCollection')} label="Home sample collection" />
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="Collection radius (km)" type="number" min={1} max={100} name="collectionRadiusKm" value={form.collectionRadiusKm} onChange={set('collectionRadiusKm')} error={errors.collectionRadiusKm} />
          <Field label="Bookings per collection slot" type="number" min={1} max={200} name="slotCapacity" value={form.slotCapacity} onChange={set('slotCapacity')} error={errors.slotCapacity} hint="How many homes your team can visit in one time slot" />
        </div>
      </div>

      <div>
        <p className="mb-1.5 text-sm font-semibold text-ink-800">Lab location</p>
        <p className="mb-2 text-xs text-ink-500">Optional — helps match nearby patients and plan collection routes.</p>
        <LocationPicker
          value={{ lat: form.lat, lng: form.lng }}
          onChange={(p) => setForm((f) => ({ ...f, lat: p.lat, lng: p.lng }))}
          onAddress={(a) => setForm((f) => ({ ...f, address: f.address || a.formattedAddress, area: a.area || f.area, city: a.city || f.city, pincode: a.pincode || f.pincode }))}
        />
        {errors.lat ? <p className="mt-1 text-xs font-medium text-emergency-700">{errors.lat}</p> : null}
      </div>
    </div>
  )

  if (part === 'details') return details
  if (part === 'location') return location
  return (
    <div className="space-y-8">
      {details}
      {location}
    </div>
  )
}
