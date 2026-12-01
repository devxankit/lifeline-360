import { useEffect, useState } from 'react'
import { useAdminAuth } from '../../context/AuthContext'
import { bloodRequestsApi } from '../../services/adminApi'
import { Badge, Btn, Field, Modal, Spinner, formatDateTime } from '../common/ui'
import { CancelBox, Section, Timeline, useAction } from './BookingParts'

export const BLOOD_STATUS = { pending: ['Waiting for bank', 'amber'], accepted: ['Units reserved', 'blue'], declined: ['Declined by bank', 'red'], collected: ['Collected', 'green'], cancelled: ['Cancelled', 'gray'] }
export const BloodStatus = ({ status }) => <Badge tone={BLOOD_STATUS[status]?.[1]}>{BLOOD_STATUS[status]?.[0] ?? status}</Badge>
const URGENCY_TONE = { Critical: 'red', Urgent: 'amber', Planned: 'gray' }

/** One blood request. Banks have no panel yet: staff call the bank and record its answer here. */
export default function BloodRequestDetail({ id, onClose, onChanged }) {
  const { can } = useAdminAuth()
  const [r, setR] = useState(null)
  const [note, setNote] = useState('')
  const [hours, setHours] = useState(6)
  const load = () => bloodRequestsApi.get(id).then((x) => setR(x.data))
  const { busy, run, ErrorBox } = useAction(load, onChanged)
  useEffect(() => {
    load()
  }, [id]) // eslint-disable-line react-hooks/exhaustive-deps
  const rid = r?._id
  const write = can('bookings.write')
  return (
    <Modal open onClose={onClose} size="lg" title={r ? `${r.code} · ${r.units} × ${r.group} ${r.component}` : 'Blood request'}>
      {!r ? (
        <Spinner />
      ) : (
        <div className="space-y-6 text-sm">
          <div className="flex flex-wrap items-center gap-3">
            <BloodStatus status={r.status} />
            <Badge tone={URGENCY_TONE[r.urgency]}>{r.urgency}</Badge>
            <span className="text-ink-500">Raised {formatDateTime(r.createdAt)}</span>
          </div>
          <ErrorBox />
          <div className="grid gap-4 sm:grid-cols-2">
            <Section title="Requester">
              <p className="font-medium text-ink-900">{r.customer?.name || 'Customer'} · <a className="text-brand-600" href={`tel:${r.contactPhone || r.customer?.phone}`}>{r.contactPhone || r.customer?.phone}</a></p>
              <p className="text-ink-700">Patient {r.patient} · {r.hospital}</p>
              <p className="text-ink-500">{r.hasPrescription ? 'Has a doctor’s requisition' : 'No requisition yet'}</p>
            </Section>
            <Section title="Blood bank">
              <p className="text-ink-900">{r.bank?.name}</p>
              <p className="text-ink-700">{[r.bank?.area, r.bank?.city].filter(Boolean).join(', ')}</p>
              {r.bank?.phone ? <a className="text-brand-600" href={`tel:${r.bank.phone}`}>{r.bank.phone}</a> : <p className="text-warning">No phone saved for this bank</p>}
            </Section>
          </div>
          {r.reservedUntil ? <p>Reserved until {formatDateTime(r.reservedUntil)}{r.bankNote ? ` — ${r.bankNote}` : ''}</p> : r.bankNote ? <p>Bank: {r.bankNote}</p> : null}
          {write && r.status === 'pending' ? (
            <div className="flex flex-wrap items-end gap-2 rounded-lg bg-brand-50 p-3">
              <Field className="min-w-56 flex-1" label="Bank’s note for the requester" value={note} onChange={(e) => setNote(e.target.value)} />
              <Field className="w-32" type="number" label="Hold (hours)" value={hours} onChange={(e) => setHours(e.target.value)} />
              <Btn loading={busy} onClick={() => run(() => bloodRequestsApi.respond(rid, { decision: 'accept', note, reserveHours: Number(hours) || 6 }))}>Bank accepted</Btn>
              <Btn variant="secondary" loading={busy} onClick={() => run(() => bloodRequestsApi.respond(rid, { decision: 'decline', note }))}>Bank declined</Btn>
            </div>
          ) : null}
          {write && ['pending', 'accepted'].includes(r.status) ? (
            <div className="flex flex-wrap gap-2">
              {r.status === 'accepted' ? <Btn variant="secondary" loading={busy} onClick={() => run(() => bloodRequestsApi.collected(rid))}>Mark collected</Btn> : null}
              <CancelBox busy={busy} label="Cancel request" who="the requester" onCancel={(x) => run(() => bloodRequestsApi.cancel(rid, x))} />
            </div>
          ) : null}
          <Timeline items={r.timeline} labels={BLOOD_STATUS} />
        </div>
      )}
    </Modal>
  )
}
