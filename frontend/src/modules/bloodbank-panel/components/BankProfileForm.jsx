import { useState } from 'react'
import { MapPin, X } from 'lucide-react'
import { cn } from '@/lib/cn'
import { COMPONENTS, Field, Toggle } from './ui'
import LocationPicker from '@/components/maps/LocationPicker'

export const CATEGORIES = ['Hospital-based', 'Standalone', 'Government', 'Charitable / NGO']

/** Server profile → flat form state. */
export function formFromPartner(p = {}) {
  const d = p.details || {}
  return {
    displayName: p.displayName || '',
    city: p.city || '',
    area: p.area || '',
    category: d.category || '',
    parentHospital: d.parentHospital || '',
    inCharge: d.inCharge || '',
    licenceNo: d.licenceNo || '',
    phone: (d.phone || '').replace(/^\+91/, ''),
    email: d.email || '',
    address: d.address || '',
    pincode: d.pincode || '',
    open24x7: d.open24x7 ?? true,
    opensAt: d.opensAt || '09:00',
    closesAt: d.closesAt || '21:00',
    serviceRadiusKm: d.serviceRadiusKm ?? 25,
    serviceAreas: d.serviceAreas || [],
    components: d.components?.length ? d.components : ['Whole blood', 'Red cells (PRBC)'],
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
    details: { ...d, serviceRadiusKm: Number(d.serviceRadiusKm) || 25, ...(lat !== '' && lng !== '' ? { location: { lat: Number(lat), lng: Number(lng) } } : {}) },
  }
}

/** Server field errors ("details.address") → form keys ("address"). */
export const flattenErrors = (fe = {}) => Object.fromEntries(Object.entries(fe).map(([k, v]) => [k.replace(/^details\./, '').replace(/^location\..*/, 'lat'), v]))

export const DETAIL_KEYS = ['displayName', 'category', 'parentHospital', 'inCharge', 'licenceNo', 'phone', 'email']

/**
 * The registration profile in two parts: `details` (who you are) and
 * `location` (where you are, hours, what you supply). `part="all"` shows both.
 */
export default function BankProfileForm({ form, setForm, errors = {}, part = 'all' }) {
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e?.target ? e.target.value : e }))
  const [areaDraft, setAreaDraft] = useState('')
  const addArea = () => {
    const v = areaDraft.trim()
    if (v && !form.serviceAreas.includes(v)) setForm((f) => ({ ...f, serviceAreas: [...f.serviceAreas, v].slice(0, 30) }))
    setAreaDraft('')
  }
  const toggleComponent = (c) => setForm((f) => ({ ...f, components: f.components.includes(c) ? f.components.filter((x) => x !== c) : [...f.components, c] }))

  const details = (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field className="sm:col-span-2" label="Blood bank name" required name="displayName" placeholder="e.g. Rotary Blood Centre" value={form.displayName} onChange={set('displayName')} error={errors.displayName} />
      <div className="sm:col-span-2">
        <span className="mb-1.5 block text-sm font-semibold text-ink-800">
          Type of blood bank <span className="text-emergency-600">*</span>
        </span>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="Type of blood bank">
          {CATEGORIES.map((c) => (
            <button key={c} type="button" role="radio" aria-checked={form.category === c} onClick={() => set('category')(c)} className={cn('rounded-xl border px-3 py-2.5 text-left text-sm font-semibold transition', form.category === c ? 'border-emergency-500 bg-emergency-50 text-emergency-800 ring-2 ring-emergency-100' : 'border-ink-200 text-ink-700 hover:border-ink-300')}>
              {c}
            </button>
          ))}
        </div>
        {errors.category ? <span className="mt-1 block text-xs font-medium text-emergency-700">{errors.category}</span> : null}
      </div>
      {form.category === 'Hospital-based' ? <Field className="sm:col-span-2" label="Hospital it belongs to" name="parentHospital" value={form.parentHospital} onChange={set('parentHospital')} error={errors.parentHospital} /> : null}
      <Field label="Licence number (Form 28C)" required name="licenceNo" placeholder="e.g. DL-BB-2019-0042" value={form.licenceNo} onChange={set('licenceNo')} error={errors.licenceNo} />
      <Field label="Medical officer in charge" required name="inCharge" placeholder="Dr. full name" value={form.inCharge} onChange={set('inCharge')} error={errors.inCharge} />
      <Field label="Blood bank phone" required name="phone" inputMode="tel" placeholder="Landline or mobile" hint="Customers call this number. Staffed during your hours." value={form.phone} onChange={(e) => set('phone')(e.target.value.replace(/[^\d+]/g, '').slice(0, 13))} error={errors.phone} />
      <Field label="Email" type="email" name="email" placeholder="bloodbank@hospital.in" value={form.email} onChange={set('email')} error={errors.email} />
    </div>
  )

  const location = (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field className="sm:col-span-2" as="textarea" rows={2} label="Full address" required name="address" placeholder="Building, street, landmark" value={form.address} onChange={set('address')} error={errors.address} />
      <Field label="Area / locality" required name="area" value={form.area} onChange={set('area')} error={errors.area} />
      <div className="grid grid-cols-2 gap-3">
        <Field label="City" required name="city" value={form.city} onChange={set('city')} error={errors.city} />
        <Field label="Pincode" required name="pincode" inputMode="numeric" value={form.pincode} onChange={(e) => set('pincode')(e.target.value.replace(/\D/g, '').slice(0, 6))} error={errors.pincode} />
      </div>

      <div className="rounded-2xl border border-ink-200 p-4 sm:col-span-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="flex items-center gap-1.5 text-sm font-semibold text-ink-800">
              <MapPin className="size-4 text-emergency-600" aria-hidden /> Map location <span className="text-emergency-600">*</span>
            </p>
            <p className="mt-0.5 text-xs text-ink-500">Used to show you to patients nearby and to sort by distance.</p>
          </div>
        </div>
        <LocationPicker
          className="mt-3"
          value={{ lat: form.lat, lng: form.lng }}
          onChange={(p) => setForm((f) => ({ ...f, lat: p.lat, lng: p.lng }))}
          onAddress={(a) => setForm((f) => ({ ...f, address: f.address || a.formattedAddress, area: a.area || f.area, city: a.city || f.city, pincode: a.pincode || f.pincode }))}
        />
        {errors.lat ? <p className="mt-1 text-xs font-medium text-emergency-700">{errors.lat}</p> : null}
      </div>

      <div className="sm:col-span-2">
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold text-ink-800">Service radius</span>
          <span className="font-display text-sm font-extrabold text-emergency-700 tabular-nums">{form.serviceRadiusKm} km</span>
        </div>
        <input type="range" min="1" max="100" step="1" aria-label="Service radius in km" value={form.serviceRadiusKm} onChange={set('serviceRadiusKm')} className="mt-2 w-full accent-emergency-600" />
        <p className="text-xs text-ink-500">How far from your bank you accept requests from.</p>
      </div>

      <div className="sm:col-span-2">
        <span className="mb-1.5 block text-sm font-semibold text-ink-800">Areas you serve (optional)</span>
        <div className="flex gap-2">
          <input className="h-11 min-w-0 flex-1 rounded-xl border border-ink-200 px-3.5 text-sm focus:border-brand-500 focus:ring-3 focus:ring-brand-100 focus:outline-none" placeholder="Add a locality or pincode" value={areaDraft} onChange={(e) => setAreaDraft(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addArea())} />
          <button type="button" onClick={addArea} className="h-11 rounded-xl border border-ink-200 px-4 text-sm font-semibold hover:bg-ink-50">
            Add
          </button>
        </div>
        {form.serviceAreas.length ? (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {form.serviceAreas.map((a) => (
              <span key={a} className="inline-flex items-center gap-1 rounded-full bg-ink-100 py-1 pr-1 pl-3 text-xs font-semibold text-ink-700">
                {a}
                <button type="button" aria-label={`Remove ${a}`} onClick={() => setForm((f) => ({ ...f, serviceAreas: f.serviceAreas.filter((x) => x !== a) }))} className="grid size-5 place-items-center rounded-full hover:bg-ink-200">
                  <X className="size-3" />
                </button>
              </span>
            ))}
          </div>
        ) : null}
      </div>

      <div className="rounded-2xl border border-ink-200 p-4 sm:col-span-2">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-ink-800">Open 24 hours</p>
            <p className="text-xs text-ink-500">Most licensed blood banks run round the clock.</p>
          </div>
          <Toggle checked={form.open24x7} onChange={set('open24x7')} label="Open 24 hours" />
        </div>
        {!form.open24x7 ? (
          <div className="mt-3 grid grid-cols-2 gap-3">
            <Field label="Opens at" type="time" name="opensAt" value={form.opensAt} onChange={set('opensAt')} error={errors.opensAt} />
            <Field label="Closes at" type="time" name="closesAt" value={form.closesAt} onChange={set('closesAt')} error={errors.closesAt} />
          </div>
        ) : null}
      </div>

      <div className="sm:col-span-2">
        <span className="mb-1.5 block text-sm font-semibold text-ink-800">
          Components you supply <span className="text-emergency-600">*</span>
        </span>
        <div className="grid grid-cols-2 gap-2">
          {COMPONENTS.map((c) => {
            const on = form.components.includes(c)
            return (
              <button key={c} type="button" role="checkbox" aria-checked={on} onClick={() => toggleComponent(c)} className={cn('flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left text-sm font-semibold transition', on ? 'border-emergency-500 bg-emergency-50 text-emergency-800' : 'border-ink-200 text-ink-700')}>
                <span className={cn('grid size-4 shrink-0 place-items-center rounded border text-[10px]', on ? 'border-emergency-600 bg-emergency-600 text-white' : 'border-ink-300')}>{on ? '✓' : ''}</span>
                {c}
              </button>
            )
          })}
        </div>
        {errors.components ? <span className="mt-1 block text-xs font-medium text-emergency-700">{errors.components}</span> : null}
      </div>
    </div>
  )

  if (part === 'details') return details
  if (part === 'location') return location
  return (
    <div className="space-y-8">
      {details}
      <hr className="border-ink-100" />
      {location}
    </div>
  )
}
