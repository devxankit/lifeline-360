import { useEffect, useRef, useState } from 'react'
import { useAdminAuth } from '../../context/AuthContext'
import { catalogApi, labBookingsApi, partnersApi } from '../../services/adminApi'
import { Badge, Btn, Field, Modal, Spinner, formatDateTime } from '../common/ui'
import { rupees } from './AmbulanceBookingDetail'
import { CancelBox, Section, Timeline, useAction } from './BookingParts'

export const LAB_STATUS = {
  booked: ['Booked', 'amber'],
  agent_assigned: ['Agent assigned', 'blue'],
  sample_collected: ['Sample collected', 'blue'],
  processing: ['Processing', 'blue'],
  report_ready: ['Report ready', 'green'],
  cancelled: ['Cancelled', 'gray'],
}
export const LabStatus = ({ status }) => <Badge tone={LAB_STATUS[status]?.[1]}>{LAB_STATUS[status]?.[0] ?? status}</Badge>

/** One lab booking. The ops team moves it along: assign agent → collected → processing → upload report. */
export default function LabBookingDetail({ id, onClose, onChanged }) {
  const { can } = useAdminAuth()
  const [b, setB] = useState(null)
  const [agent, setAgent] = useState({ name: '', phone: '' })
  const [note, setNote] = useState('')
  const fileRef = useRef(null)
  const [labs, setLabs] = useState([])
  const [labCode, setLabCode] = useState('')
  useEffect(() => {
    catalogApi('labs').list({ limit: 200, active: true }).then((r) => setLabs(r.data)).catch(() => {})
  }, [])
  const load = () => labBookingsApi.get(id).then((r) => { setB(r.data); setAgent({ name: r.data.agent?.name || '', phone: r.data.agent?.phone || '' }) })
  const { busy, run, ErrorBox } = useAction(load, onChanged)
  useEffect(() => {
    load()
  }, [id]) // eslint-disable-line react-hooks/exhaustive-deps

  const bid = b?._id
  const write = can('bookings.write')
  return (
    <Modal open onClose={onClose} size="lg" title={b ? `${b.code} · Lab tests` : 'Lab booking'}>
      {!b ? (
        <Spinner />
      ) : (
        <div className="space-y-6 text-sm">
          <div className="flex flex-wrap items-center gap-3">
            <LabStatus status={b.status} />
            <span className="text-ink-500">Booked {formatDateTime(b.createdAt)}</span>
            <Badge tone={b.payment?.status === 'paid' ? 'green' : 'amber'}>{b.payment?.status === 'paid' ? `Paid (${b.payment.method})` : b.paymentMethod === 'cash' ? 'Cash at collection' : 'Payment due (online)'}</Badge>
          </div>
          <ErrorBox />
          {b.cancelReason ? <p className="rounded-lg bg-ink-50 p-2">Cancelled by {b.cancelledBy}: {b.cancelReason}</p> : null}
          <div className="grid gap-4 sm:grid-cols-2">
            <Section title="Customer & patient">
              <p className="font-medium text-ink-900">{b.customer?.name || 'Customer'} · <a className="text-brand-600" href={`tel:${b.customer?.phone}`}>{b.customer?.phone}</a></p>
              <p className="text-ink-700">{[b.patient?.name, b.patient?.age != null && `${b.patient.age} yrs`, b.patient?.gender].filter(Boolean).join(', ')}</p>
            </Section>
            <Section title="Collection">
              <p className="text-ink-900">{b.slotDate} · {b.slotLabel}</p>
              <p className="text-ink-700">{[b.address?.line, b.address?.area, b.address?.city, b.address?.pincode].filter(Boolean).join(', ')}</p>
              {b.address?.location?.lat != null ? <a className="text-brand-600" target="_blank" rel="noopener noreferrer" href={`https://www.google.com/maps?q=${b.address.location.lat},${b.address.location.lng}`}>Open map</a> : null}
            </Section>
          </div>
          <Section title="Tests">
            <ul className="divide-y divide-ink-100">
              {b.items.map((i) => (
                <li key={i.test} className="flex justify-between py-1.5"><span>{i.name}{i.preparation ? <span className="block text-xs text-ink-500">{i.preparation}</span> : null}</span><span className="tabular-nums">{rupees(i.price)}</span></li>
              ))}
            </ul>
            <p className="mt-2 tabular-nums">Total {rupees(b.totals?.total)}{b.totals?.memberDiscount ? ` (member discount ${rupees(b.totals.memberDiscount)})` : ''}{b.totals?.collectionFee ? ` · collection fee ${rupees(b.totals.collectionFee)}` : ''}</p>
          </Section>

          {write && ['booked', 'agent_assigned'].includes(b.status) ? (
            <div className="flex flex-wrap items-end gap-2 rounded-lg bg-brand-50 p-3">
              <Field className="min-w-48 flex-1" label="Collection agent" value={agent.name} onChange={(e) => setAgent({ ...agent, name: e.target.value })} />
              <Field className="w-44" label="Mobile" value={agent.phone} onChange={(e) => setAgent({ ...agent, phone: e.target.value })} />
              <Btn loading={busy} onClick={() => run(() => labBookingsApi.assign(bid, agent))}>{b.agent?.name ? 'Change agent' : 'Assign'}</Btn>
              {b.status === 'agent_assigned' ? <Btn variant="secondary" loading={busy} onClick={() => run(() => labBookingsApi.collected(bid))}>Sample collected</Btn> : null}
            </div>
          ) : null}
          {b.labName ? <p className="rounded-lg bg-aqua-50 p-3 text-aqua-800">Booked from <strong>{b.labName}</strong>’s own catalogue — the lab runs collection, testing and the report from its Laboratory panel. Step in here only if needed.</p> : null}
          {b.lab?.name ? <p>Processing lab: <strong>{b.lab.name}</strong> · sent {formatDateTime(b.lab.sentAt)}</p> : null}
          {write && !b.labPartner && ['sample_collected', 'processing'].includes(b.status) && labs.length ? (
            <div className="flex flex-wrap items-end gap-2 rounded-lg border border-ink-200 p-3">
              <Field className="min-w-56 flex-1" label={b.lab?.name ? 'Move to another lab' : 'Send sample to a partner lab'} as="select" value={labCode} onChange={(e) => setLabCode(e.target.value)} hint="The lab sees it in their panel and uploads the report.">
                <option value="">Choose a lab…</option>
                {labs.map((l) => <option key={l.code} value={l.code}>{l.name}{l.city ? ` · ${l.city}` : ''}</option>)}
              </Field>
              <Btn variant="secondary" loading={busy} disabled={!labCode} onClick={() => run(() => labBookingsApi.sendToLab(bid, labCode))}>Send</Btn>
            </div>
          ) : null}
          {write && b.status === 'sample_collected' ? <Btn variant="secondary" loading={busy} onClick={() => run(() => labBookingsApi.processing(bid))}>Mark processing</Btn> : null}
          {write && ['sample_collected', 'processing', 'report_ready'].includes(b.status) ? (
            <div className="flex flex-wrap items-end gap-2 rounded-lg border border-ink-200 p-3">
              <Field className="min-w-48 flex-1" label={b.report?.file ? 'Replace report — note for the patient' : 'Report — note for the patient (optional)'} value={note} onChange={(e) => setNote(e.target.value)} />
              <input ref={fileRef} type="file" accept="application/pdf,image/png,image/jpeg,image/webp" className="text-sm" aria-label="Report file (PDF or image)" />
              <Btn loading={busy} onClick={() => fileRef.current?.files?.[0] && run(() => labBookingsApi.uploadReport(bid, fileRef.current.files[0], note))}>Upload report</Btn>
            </div>
          ) : null}
          {b.report?.file ? <p><a className="text-brand-600" target="_blank" rel="noopener noreferrer" href={partnersApi.fileUrl(b.report.file)}>Open report</a> · uploaded {formatDateTime(b.report.uploadedAt)}{b.report.note ? ` — ${b.report.note}` : ''}</p> : null}
          {write && b.status !== 'cancelled' ? (
            <div className="flex flex-wrap gap-2">
              {b.payment?.status !== 'paid' ? <Btn variant="secondary" loading={busy} onClick={() => run(() => labBookingsApi.cash(bid))}>Cash received {rupees(b.totals?.total)}</Btn> : null}
              {['booked', 'agent_assigned', 'sample_collected', 'processing'].includes(b.status) ? <CancelBox busy={busy} onCancel={(r) => run(() => labBookingsApi.cancel(bid, r))} /> : null}
            </div>
          ) : null}
          <Timeline items={b.timeline} labels={LAB_STATUS} />
        </div>
      )}
    </Modal>
  )
}
