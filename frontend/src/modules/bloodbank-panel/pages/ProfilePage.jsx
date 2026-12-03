import { useState } from 'react'
import { Link } from 'react-router-dom'
import { BadgeCheck, ChevronRight, Clock, History, LifeBuoy, LogOut, Mail, MapPin, Pencil, Phone } from 'lucide-react'
import { partnerApi } from '../api'
import { usePanel } from '../context/PanelContext'
import { BASE } from '../layout/PanelLayout'
import BankProfileForm, { bodyFromForm, flattenErrors, formFromPartner } from '../components/BankProfileForm'
import Documents from '../components/Documents'
import { Alert, Button, Card, CardHeader, PageTitle } from '../components/ui'

function Info({ icon: Icon, label, children }) {
  return (
    <div className="flex gap-3 py-3">
      <Icon className="mt-0.5 size-4 shrink-0 text-ink-400" aria-hidden />
      <div className="min-w-0">
        <p className="text-xs font-semibold tracking-wide text-ink-500 uppercase">{label}</p>
        <p className="mt-0.5 text-sm text-ink-900">{children || '—'}</p>
      </div>
    </div>
  )
}

export default function ProfilePage() {
  const { reg, setReg, user, signOut, toast } = usePanel()
  const p = reg.partner
  const d = p.details || {}
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState(() => formFromPartner(p))
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')

  const save = async () => {
    setBusy(true)
    setErrors({})
    setNotice('')
    try {
      const next = await partnerApi.saveProfile(bodyFromForm(form))
      setReg(next)
      setEditing(false)
      toast(next.partner.status === 'pending' ? { tone: 'warning', title: 'Sent for re-verification', text: 'You changed your name or licence, so our team will check it again.' } : { tone: 'success', title: 'Profile saved', text: 'Patients see your updated details now.' })
    } catch (e) {
      setErrors(flattenErrors(e.fieldErrors))
      if (!Object.keys(e.fieldErrors || {}).length) setNotice(e.message)
    } finally {
      setBusy(false)
    }
  }

  if (editing) {
    return (
      <>
        <PageTitle title="Edit bank profile" description="Changing the bank name or licence number sends your bank for re-verification." />
        <Card className="p-5">
          <BankProfileForm form={form} setForm={setForm} errors={errors} />
          {notice ? <Alert className="mt-4">{notice}</Alert> : null}
          <div className="mt-6 flex justify-end gap-2 border-t border-ink-100 pt-4">
            <Button
              variant="outline"
              onClick={() => {
                setForm(formFromPartner(p))
                setErrors({})
                setEditing(false)
              }}
            >
              Cancel
            </Button>
            <Button loading={busy} onClick={save}>
              Save changes
            </Button>
          </div>
        </Card>
      </>
    )
  }

  return (
    <>
      <PageTitle
        title="Bank profile"
        actions={
          <Button variant="outline" icon={Pencil} onClick={() => setEditing(true)}>
            Edit profile
          </Button>
        }
      />
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="space-y-5">
          <Card className="overflow-hidden">
            <div className="bg-gradient-to-br from-ink-900 to-ink-800 px-5 py-6 text-white">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-xl font-extrabold text-white">{p.displayName}</h2>
                <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-300/30">
                  <BadgeCheck className="size-3.5" aria-hidden /> Verified
                </span>
              </div>
              <p className="mt-1 text-sm text-ink-300">
                {d.category}
                {d.parentHospital ? ` · ${d.parentHospital}` : ''} · Licence {d.licenceNo}
              </p>
            </div>
            <div className="grid divide-ink-100 px-5 sm:grid-cols-2 sm:gap-x-6">
              <Info icon={MapPin} label="Address">
                {[d.address, p.area, p.city, d.pincode].filter(Boolean).join(', ')}
              </Info>
              <Info icon={Clock} label="Hours">
                {d.open24x7 ? 'Open 24 hours' : `${d.opensAt} – ${d.closesAt}`}
              </Info>
              <Info icon={Phone} label="Bank phone">
                {d.phone}
              </Info>
              <Info icon={Mail} label="Email">
                {d.email}
              </Info>
              <Info icon={BadgeCheck} label="Medical officer in charge">
                {d.inCharge}
              </Info>
              <Info icon={MapPin} label="Service area">
                {`Within ${d.serviceRadiusKm} km`}
                {d.serviceAreas?.length ? ` · ${d.serviceAreas.join(', ')}` : ''}
              </Info>
            </div>
            <div className="border-t border-ink-100 px-5 py-3 text-sm text-ink-600">
              Supplies: <span className="font-medium text-ink-900">{(d.components || []).join(', ')}</span>
            </div>
          </Card>
          <Card>
            <CardHeader title="KYC documents" description="Keep licences current — expired documents pause your listing." />
            <div className="px-5">
              <Documents documents={reg.documents} onChange={setReg} />
            </div>
          </Card>
        </div>
        <div className="space-y-5">
          <Card>
            <CardHeader title="Account" />
            <div className="px-5 py-2">
              <Info icon={Phone} label="Signed in with">
                {user?.phone}
              </Info>
            </div>
            <nav className="border-t border-ink-100">
              {[
                { to: `${BASE}/history`, icon: History, label: 'Request history' },
                { to: `${BASE}/support`, icon: LifeBuoy, label: 'Help & support' },
              ].map((l) => (
                <Link key={l.to} to={l.to} className="flex items-center gap-3 border-b border-ink-100 px-5 py-3.5 text-sm font-semibold text-ink-800 hover:bg-ink-50">
                  <l.icon className="size-4 text-ink-500" aria-hidden /> <span className="flex-1">{l.label}</span> <ChevronRight className="size-4 text-ink-300" />
                </Link>
              ))}
              <button type="button" onClick={signOut} className="flex w-full items-center gap-3 px-5 py-3.5 text-sm font-semibold text-emergency-700 hover:bg-emergency-50">
                <LogOut className="size-4" aria-hidden /> Sign out
              </button>
            </nav>
          </Card>
        </div>
      </div>
    </>
  )
}
