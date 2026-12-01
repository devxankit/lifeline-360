import { useEffect, useState } from 'react'
import { useAdminAuth } from '../../context/AuthContext'
import { doctorAppointmentsApi } from '../../services/adminApi'
import { Badge, Btn, Field, Modal, Spinner, formatDateTime } from '../common/ui'
import { rupees } from './AmbulanceBookingDetail'
import { CancelBox, Section, Timeline, useAction } from './BookingParts'

export const DOC_STATUS = { booked: ['Booked', 'blue'], completed: ['Completed', 'green'], no_show: ['No-show', 'amber'], cancelled: ['Cancelled', 'gray'] }
export const DocStatus = ({ status }) => <Badge tone={DOC_STATUS[status]?.[1]}>{DOC_STATUS[status]?.[0] ?? status}</Badge>

export default function DoctorAppointmentDetail({ id, onClose, onChanged }) {
  const { can } = useAdminAuth()
  const [a, setA] = useState(null)
  const [notes, setNotes] = useState('')
  const load = () => doctorAppointmentsApi.get(id).then((r) => setA(r.data))
  const { busy, run, ErrorBox } = useAction(load, onChanged)
  useEffect(() => {
    load()
  }, [id]) // eslint-disable-line react-hooks/exhaustive-deps
  const aid = a?._id
  const write = can('bookings.write')
  return (
    <Modal open onClose={onClose} size="lg" title={a ? `${a.code} · ${a.doctor?.name}` : 'Appointment'}>
      {!a ? (
        <Spinner />
      ) : (
        <div className="space-y-6 text-sm">
          <div className="flex flex-wrap items-center gap-3">
            <DocStatus status={a.status} />
            <Badge tone={a.mode === 'video' ? 'blue' : 'gray'}>{a.mode === 'video' ? 'Video consult' : 'Clinic visit'}</Badge>
            <Badge tone={a.payment?.status === 'paid' ? 'green' : 'amber'}>{a.payment?.status === 'paid' ? `Paid (${a.payment.method})` : a.paymentMethod === 'cash' ? 'Pay at clinic' : 'Payment due (online)'}</Badge>
          </div>
          <ErrorBox />
          {a.cancelReason ? <p className="rounded-lg bg-ink-50 p-2">Cancelled by {a.cancelledBy}: {a.cancelReason}</p> : null}
          <div className="grid gap-4 sm:grid-cols-2">
            <Section title="Patient">
              <p className="font-medium text-ink-900">{a.customer?.name || 'Customer'} · <a className="text-brand-600" href={`tel:${a.customer?.phone}`}>{a.customer?.phone}</a></p>
              <p className="text-ink-700">{[a.patient?.name, a.patient?.age != null && `${a.patient.age} yrs`, a.patient?.gender].filter(Boolean).join(', ')}</p>
              {a.patient?.symptoms ? <p className="text-ink-700">Symptoms: {a.patient.symptoms}</p> : null}
            </Section>
            <Section title="When · doctor">
              <p className="text-ink-900">{formatDateTime(a.startAt)} · {a.minutes} min</p>
              <p className="text-ink-700">{a.doctor?.name}{a.doctor?.role ? ` · ${a.doctor.role}` : ''}{a.mode === 'clinic' && a.doctor?.clinic ? ` · ${a.doctor.clinic}` : ''}</p>
              {a.videoRoom ? <a className="text-brand-600" target="_blank" rel="noopener noreferrer" href={a.videoRoom}>Open video room</a> : null}
            </Section>
          </div>
          <p className="tabular-nums">Fee {rupees(a.fee)}{a.memberDiscount ? ` − member discount ${rupees(a.memberDiscount)}` : ''} = <strong>{rupees(a.total)}</strong></p>
          {a.doctorNotes ? <p className="rounded-lg bg-ink-50 p-2">Doctor’s notes: {a.doctorNotes}</p> : null}
          {write && a.status === 'booked' ? (
            <div className="space-y-2 rounded-lg bg-brand-50 p-3">
              <Field label="Doctor’s notes for the patient (optional)" as="textarea" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
              <div className="flex flex-wrap gap-2">
                <Btn loading={busy} onClick={() => run(() => doctorAppointmentsApi.close(aid, { outcome: 'completed', notes }))}>Mark completed</Btn>
                <Btn variant="secondary" loading={busy} onClick={() => run(() => doctorAppointmentsApi.close(aid, { outcome: 'no_show', notes }))}>No-show</Btn>
                {a.payment?.status !== 'paid' && a.paymentMethod === 'cash' ? <Btn variant="secondary" loading={busy} onClick={() => run(() => doctorAppointmentsApi.cash(aid))}>Cash received {rupees(a.total)}</Btn> : null}
                <CancelBox busy={busy} label="Cancel appointment" onCancel={(r) => run(() => doctorAppointmentsApi.cancel(aid, r))} />
              </div>
            </div>
          ) : null}
          <Timeline items={a.timeline} labels={DOC_STATUS} />
        </div>
      )}
    </Modal>
  )
}
