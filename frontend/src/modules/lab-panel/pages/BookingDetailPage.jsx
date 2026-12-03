import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Banknote, Clock, ExternalLink, FileText, Home, MapPin, TestTube, UserRound } from 'lucide-react'
import { labApi } from '../api'
import { usePanel } from '../context/PanelContext'
import { BASE } from '../layout/PanelLayout'
import { BookingActions, CallLink, PaymentBadge, StepTrack } from '../components/BookingParts'
import { Alert, Badge, Card, CardHeader, Spinner, StatusBadge, formatDateTime, formatDay, rupees } from '../components/ui'

const EVENT = {
  booked: 'Booked by the patient',
  agent_assigned: 'Collector assigned',
  sample_collected: 'Sample collected',
  processing: 'Processing started',
  report_ready: 'Report delivered',
  rescheduled: 'Rescheduled',
  cancelled: 'Cancelled',
  sent_to_lab: 'Sent to lab',
}

function Row({ label, children }) {
  return (
    <div className="flex justify-between gap-4 py-1.5 text-sm">
      <span className="text-ink-500">{label}</span>
      <span className="text-right font-medium text-ink-900">{children}</span>
    </div>
  )
}

export default function BookingDetailPage() {
  const { id } = useParams()
  const { tick } = usePanel()
  const [b, setB] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    labApi
      .booking(id)
      .then((x) => (setB(x), setError('')))
      .catch((e) => setError(e.message))
  }, [id, tick])

  if (!b) return error ? <Alert>{error}</Alert> : <Spinner />
  const addr = b.address || {}
  const mapUrl = addr.location?.lat ? `https://www.google.com/maps?q=${addr.location.lat},${addr.location.lng}` : `https://www.google.com/maps/search/${encodeURIComponent([addr.line, addr.area, addr.city, addr.pincode].filter(Boolean).join(', '))}`
  const prep = [...new Set((b.items || []).map((i) => i.preparation).filter(Boolean))]

  return (
    <>
      <Link to={`${BASE}/bookings`} className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-ink-600 hover:text-ink-900">
        <ArrowLeft className="size-4" /> Bookings
      </Link>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-2xl font-extrabold tracking-tight sm:text-[28px]">{b.code}</h1>
            <StatusBadge status={b.status} />
          </div>
          <p className="mt-1 text-sm text-ink-500">Booked {formatDateTime(b.createdAt)}</p>
        </div>
      </div>

      <Card className="mb-5 p-4 sm:p-5">
        <StepTrack status={b.status} />
        {b.status === 'cancelled' ? (
          <Alert tone="warning" className="mt-3">
            Cancelled{b.cancelledBy === 'customer' ? ' by the patient' : ''}. {b.cancelReason}
          </Alert>
        ) : (
          <div className="mt-4 border-t border-ink-100 pt-4">
            <BookingActions booking={b} onChange={setB} />
          </div>
        )}
      </Card>

      <div className="grid gap-5 lg:grid-cols-[1.3fr_1fr]">
        <div className="space-y-5">
          <Card>
            <CardHeader title="Home collection" />
            <div className="space-y-4 p-4 sm:p-5">
              <div className="flex gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-aqua-50 text-aqua-700">
                  <Clock className="size-5" />
                </span>
                <div>
                  <p className="font-semibold text-ink-900">
                    {formatDay(b.slotDate)} · {b.slotLabel}
                  </p>
                  {b.rescheduled?.length ? <p className="text-xs text-ink-500">Rescheduled from {b.rescheduled[b.rescheduled.length - 1].from}</p> : null}
                </div>
              </div>
              <div className="flex gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-aqua-50 text-aqua-700">
                  <Home className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  {addr.label ? <p className="text-xs font-semibold text-ink-500 uppercase">{addr.label}</p> : null}
                  <p className="font-semibold text-ink-900">{addr.line}</p>
                  <p className="text-sm text-ink-600">{[addr.area, addr.city, addr.pincode].filter(Boolean).join(', ')}</p>
                  <a href={mapUrl} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-sm font-semibold text-aqua-700">
                    <MapPin className="size-4" /> Open in maps <ExternalLink className="size-3.5" />
                  </a>
                </div>
              </div>
              <div className="flex gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-aqua-50 text-aqua-700">
                  <UserRound className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-ink-500 uppercase">Collector</p>
                  {b.agent?.name ? (
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-ink-900">{b.agent.name}</span>
                      <CallLink phone={b.agent.phone} />
                    </div>
                  ) : (
                    <p className="text-sm text-ink-600">Not assigned yet</p>
                  )}
                </div>
              </div>
              {prep.length ? (
                <Alert tone="info">
                  <span className="font-bold">Patient preparation: </span>
                  {prep.join(' · ')}
                </Alert>
              ) : null}
            </div>
          </Card>

          <Card>
            <CardHeader title="Tests booked" description={`${b.items.length} item${b.items.length === 1 ? '' : 's'}`} />
            <ul className="divide-y divide-ink-100">
              {b.items.map((i) => (
                <li key={i.test} className="flex items-start gap-3 px-4 py-3 sm:px-5">
                  <TestTube className="mt-0.5 size-5 shrink-0 text-aqua-600" />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-ink-900">
                      {i.name} {i.kind === 'package' ? <Badge tone="aqua">Package</Badge> : null}
                    </p>
                    <p className="text-xs text-ink-500">{[i.sample && `Sample: ${i.sample}`, i.preparation].filter(Boolean).join(' · ')}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold">{rupees(i.price)}</p>
                    {i.mrp > i.price ? <p className="text-xs text-ink-400 line-through">{rupees(i.mrp)}</p> : null}
                  </div>
                </li>
              ))}
            </ul>
            <div className="border-t border-ink-100 px-4 py-3 sm:px-5">
              <Row label="Tests">{rupees(b.totals.items)}</Row>
              {b.totals.memberDiscount ? <Row label="Member discount">− {rupees(b.totals.memberDiscount)}</Row> : null}
              {b.totals.collectionFee ? <Row label="Home collection fee">{rupees(b.totals.collectionFee)}</Row> : null}
              <div className="mt-1 flex items-center justify-between border-t border-dashed border-ink-200 pt-2">
                <span className="font-bold">Total</span>
                <span className="font-display text-lg font-extrabold">{rupees(b.totals.total)}</span>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-ink-600">
                <Banknote className="size-4" /> Patient chose {b.paymentMethod === 'cash' ? 'cash at collection' : 'online payment'} <PaymentBadge b={b} />
              </div>
            </div>
          </Card>
        </div>

        <div className="space-y-5">
          <Card>
            <CardHeader title="Patient" />
            <div className="p-4 sm:p-5">
              <p className="font-display text-lg font-bold">{b.patient?.name}</p>
              <p className="text-sm text-ink-600">{[b.patient?.age ? `${b.patient.age} years` : '', b.patient?.gender, b.patient?.relation && `${b.patient.relation} of the account holder`].filter(Boolean).join(' · ')}</p>
              <div className="mt-4 rounded-xl bg-ink-50 p-3">
                <p className="text-xs font-semibold text-ink-500 uppercase">Booked by</p>
                <p className="mt-0.5 font-semibold text-ink-900">{b.customer?.name}</p>
                <div className="mt-2">
                  <CallLink phone={b.customer?.phone} />
                </div>
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader title="Report" />
            <div className="p-4 sm:p-5">
              {b.hasReport ? (
                <div className="flex gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-success-soft text-success">
                    <FileText className="size-5" />
                  </span>
                  <div>
                    <p className="font-semibold text-ink-900">Delivered {formatDateTime(b.reportAt)}</p>
                    <p className="text-sm text-ink-600">{b.reportNote || 'The patient can open it in the Lifeline 360 app.'}</p>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-ink-600">{b.status === 'cancelled' ? 'No report — booking cancelled.' : 'Upload the signed report once testing is done. The patient is notified straight away.'}</p>
              )}
            </div>
          </Card>

          <Card>
            <CardHeader title="Timeline" />
            <ol className="p-4 sm:p-5">
              {[...(b.timeline || [])].reverse().map((t, i, arr) => (
                <li key={`${t.status}-${t.at}`} className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <span className={`mt-1 size-2.5 rounded-full ${i === 0 ? 'bg-aqua-600' : 'bg-ink-300'}`} />
                    {i < arr.length - 1 ? <span className="w-px flex-1 bg-ink-200" /> : null}
                  </div>
                  <div className="pb-4">
                    <p className="text-sm font-semibold text-ink-900">{EVENT[t.status] || t.status}</p>
                    <p className="text-xs text-ink-500">
                      {formatDateTime(t.at)}
                      {t.note ? ` · ${t.note}` : ''}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </Card>
        </div>
      </div>
    </>
  )
}
