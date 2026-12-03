import { useState } from 'react'
import { BadgeCheck, FileCheck2, FlaskConical, Landmark, Phone } from 'lucide-react'
import { partnerApi } from '../api'
import { usePanel } from '../context/PanelContext'
import LabProfileForm, { bodyFromForm, checkDetails, flattenErrors, formFromPartner } from '../components/LabProfileForm'
import BankForm from '../components/BankForm'
import Documents from '../components/Documents'
import { Alert, Badge, Button, Card, CardHeader, PageTitle, Segmented, prettyPhone } from '../components/ui'

export default function ProfilePage() {
  const { reg, setReg, user, toast } = usePanel()
  const partner = reg.partner
  const [tab, setTab] = useState('profile')
  const [form, setForm] = useState(() => formFromPartner(partner))
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')

  const save = async () => {
    setNotice('')
    const missing = checkDetails(form)
    if (Object.keys(missing).length) return setErrors(missing)
    setBusy(true)
    setErrors({})
    try {
      const next = await partnerApi.saveProfile(bodyFromForm(form))
      setReg(next)
      setForm(formFromPartner(next.partner))
      if (next.partner.status !== 'approved') toast({ title: 'Sent for review', text: 'You changed your registration details, so Lifeline 360 will verify them again.', tone: 'warning' })
      else toast({ title: 'Profile saved', text: 'Patients see the update straight away.', tone: 'success' })
    } catch (e) {
      const fe = flattenErrors(e.fieldErrors)
      setErrors(fe)
      if (!Object.keys(fe).length) setNotice(e.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PageTitle title="Lab profile & KYC" description="What patients see, your verification documents and payout account." />
      <Card className="mb-5 overflow-hidden">
        <div className="flex flex-wrap items-center gap-4 bg-gradient-to-r from-aqua-50 to-white p-5">
          <span className="grid size-14 place-items-center rounded-2xl bg-aqua-600 text-white">
            <FlaskConical className="size-7" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-display text-xl font-extrabold">{partner.displayName}</p>
              <Badge tone="green">
                <BadgeCheck className="size-3.5" /> Verified
              </Badge>
              {partner.details?.accreditation ? <Badge tone="aqua">NABL {partner.details.accreditation}</Badge> : null}
            </div>
            <p className="text-sm text-ink-600">{[partner.area, partner.city].filter(Boolean).join(', ')}</p>
            <p className="mt-0.5 flex items-center gap-1 text-xs text-ink-500">
              <Phone className="size-3" /> Signed in as {prettyPhone(user?.phone || '')}
            </p>
          </div>
        </div>
      </Card>

      <Segmented
        className="mb-4 w-fit"
        value={tab}
        onChange={setTab}
        options={[
          { key: 'profile', label: 'Profile' },
          { key: 'documents', label: 'KYC documents' },
          { key: 'bank', label: 'Payout account' },
        ]}
      />

      {tab === 'profile' ? (
        <Card>
          <CardHeader title="Lab details" description="Changing the registration number sends your lab back for verification." />
          <div className="p-4 sm:p-5">
            <LabProfileForm form={form} setForm={setForm} errors={errors} />
            {notice ? <Alert className="mt-4">{notice}</Alert> : null}
          </div>
          <div className="flex justify-end border-t border-ink-100 px-4 py-3 sm:px-5">
            <Button loading={busy} onClick={save}>
              Save profile
            </Button>
          </div>
        </Card>
      ) : null}
      {tab === 'documents' ? (
        <Card>
          <CardHeader title="KYC documents" description="Replacing a required document sends your lab for a quick re-check." action={<FileCheck2 className="size-5 text-aqua-600" />} />
          <div className="px-4 sm:px-5">
            <Documents documents={reg.documents} onChange={setReg} />
          </div>
        </Card>
      ) : null}
      {tab === 'bank' ? (
        <Card>
          <CardHeader title="Payout account" description="Your earnings from online payments are sent here." action={<Landmark className="size-5 text-aqua-600" />} />
          <div className="p-4 sm:p-5">
            <BankForm bank={partner.bank} onSaved={(r) => (setReg(r), toast({ title: 'Bank account saved', tone: 'success' }))} />
          </div>
        </Card>
      ) : null}
    </>
  )
}
