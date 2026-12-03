import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Building2, Check, FileCheck2, FileX2, MessageSquare, Phone, UserRound, X } from 'lucide-react'
import { cn } from '@/lib/cn'
import { bankApi } from '../api'
import { usePanel } from '../context/PanelContext'
import { BASE } from '../layout/PanelLayout'
import { CollectSheet, RespondSheet } from '../components/RequestActions'
import { Alert, Button, Card, CardHeader, GroupChip, Spinner, StatusBadge, URGENCY, UrgencyBadge, formatDateTime, phoneLink, prettyPhone, timeAgo } from '../components/ui'

const STEP_LABEL = { pending: 'Request raised', accepted: 'Accepted · units reserved', declined: 'Declined', collected: 'Collected from the bank', cancelled: 'Cancelled' }
const BY = { customer: 'by the requester', 'blood bank': 'by your bank', admin: 'by Lifeline 360 support' }

function Row({ label, children }) {
  return (
    <div className="flex flex-col gap-0.5 py-2.5 sm:flex-row sm:gap-4">
      <dt className="w-40 shrink-0 text-xs font-semibold tracking-wide text-ink-500 uppercase sm:pt-0.5">{label}</dt>
      <dd className="min-w-0 text-sm text-ink-900">{children}</dd>
    </div>
  )
}

function CallButton({ phone, label }) {
  return (
    <a href={phoneLink(phone)} className="inline-flex h-10 items-center gap-2 rounded-xl bg-ink-900 px-4 text-sm font-semibold text-white hover:bg-ink-800">
      <Phone className="size-4" aria-hidden /> {label}
    </a>
  )
}

export default function RequestDetailPage() {
  const { id } = useParams()
  const { tick } = usePanel()
  const [r, setR] = useState(null)
  const [stock, setStock] = useState(null)
  const [error, setError] = useState('')
  const [action, setAction] = useState(null)

  useEffect(() => {
    bankApi.request(id).then(setR).catch((e) => setError(e.message))
    bankApi.stock().then((b) => setStock(b.stock)).catch(() => {})
  }, [id, tick])

  if (!r) return error ? <Alert>{error}</Alert> : <Spinner />
  const open = r.status === 'pending' || r.status === 'accepted'
  const available = stock?.[r.group]

  return (
    <div className="pb-20 lg:pb-0">
      <Link to={`${BASE}/requests`} className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-ink-600 hover:text-ink-900">
        <ArrowLeft className="size-4" /> All requests
      </Link>

      <Card className="overflow-hidden">
        <div className={cn('flex flex-wrap items-center gap-4 px-5 py-5', r.urgency === 'Critical' && r.status === 'pending' ? 'bg-gradient-to-r from-emergency-50 to-white' : '')}>
          <GroupChip group={r.group} size="lg" className="size-16 text-xl" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-xl font-extrabold sm:text-2xl">
                {r.units} unit{r.units > 1 ? 's' : ''} · {r.component}
              </h1>
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-ink-500">
              <StatusBadge status={r.status} />
              <UrgencyBadge urgency={r.urgency} />
              <span>
                {r.code} · raised {timeAgo(r.createdAt)}
              </span>
            </div>
          </div>
          {open ? (
            <div className="hidden gap-2 lg:flex">
              {r.status === 'pending' ? (
                <>
                  <Button variant="danger" icon={X} onClick={() => setAction('decline')}>
                    Decline
                  </Button>
                  <Button variant="success" icon={Check} onClick={() => setAction('accept')}>
                    Accept & reserve
                  </Button>
                </>
              ) : (
                <Button variant="dark" onClick={() => setAction('collect')}>
                  Hand over (enter code)
                </Button>
              )}
            </div>
          ) : null}
        </div>
        {r.status === 'pending' && available != null ? (
          <div className={cn('border-t px-5 py-3 text-sm font-medium', available >= r.units ? 'border-success/20 bg-success-soft text-success' : 'border-warning/20 bg-warning-soft text-warning')}>
            {available >= r.units ? `In stock: you have ${available} units of ${r.group}.` : `Short: you have ${available} unit${available === 1 ? '' : 's'} of ${r.group}. Update stock if you have more, or decline.`} {URGENCY[r.urgency]?.note}.
          </div>
        ) : null}
        {r.status === 'accepted' ? <div className="border-t border-brand-100 bg-brand-50 px-5 py-3 text-sm font-medium text-brand-800">Reserved until {formatDateTime(r.reservedUntil)}. The requester has a 4-digit collection code to show at your counter.</div> : null}
      </Card>

      <div className="mt-5 grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader title="Requester & patient" description="Call to confirm the requisition and arrange collection." />
          <dl className="divide-y divide-ink-100 px-5">
            <Row label="Patient">
              <span className="font-semibold">{r.patient}</span>
            </Row>
            <Row label="Admitted at">
              <span className="inline-flex items-center gap-1.5">
                <Building2 className="size-4 text-ink-400" aria-hidden /> {r.hospital}
              </span>
            </Row>
            <Row label="Requested by">
              <span className="inline-flex items-center gap-1.5">
                <UserRound className="size-4 text-ink-400" aria-hidden /> {r.requester?.name || 'Lifeline 360 user'}
                {r.requester?.phone ? <span className="text-ink-500">· {prettyPhone(r.requester.phone)}</span> : null}
              </span>
            </Row>
            <Row label="Contact number">{prettyPhone(r.contactPhone)}</Row>
            <Row label="Requisition form">
              {r.hasPrescription ? (
                <span className="inline-flex items-center gap-1.5 font-medium text-success">
                  <FileCheck2 className="size-4" aria-hidden /> Doctor’s requisition confirmed — collect the original at the counter
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 font-medium text-warning">
                  <FileX2 className="size-4" aria-hidden /> Not confirmed — ask for it before issuing
                </span>
              )}
            </Row>
            {r.bankNote ? (
              <Row label="Your note">
                <span className="inline-flex items-start gap-1.5">
                  <MessageSquare className="mt-0.5 size-4 text-ink-400" aria-hidden /> {r.bankNote}
                </span>
              </Row>
            ) : null}
            {r.cancelReason ? <Row label="Cancel reason">{r.cancelReason}</Row> : null}
          </dl>
          <div className="flex flex-wrap gap-2 border-t border-ink-100 px-5 py-4">
            <CallButton phone={r.contactPhone} label="Call contact" />
            {r.requester?.phone && r.requester.phone.slice(-10) !== r.contactPhone.slice(-10) ? (
              <a href={phoneLink(r.requester.phone)} className="inline-flex h-10 items-center gap-2 rounded-xl border border-ink-200 px-4 text-sm font-semibold hover:bg-ink-50">
                <Phone className="size-4" aria-hidden /> Call requester
              </a>
            ) : null}
          </div>
        </Card>

        <Card>
          <CardHeader title="Timeline" />
          <ol className="px-5 py-4">
            {r.timeline.map((t, i) => (
              <li key={`${t.status}-${i}`} className="flex gap-3">
                <div className="flex flex-col items-center">
                  <span className={cn('mt-1 size-3 rounded-full ring-4', t.status === 'declined' || t.status === 'cancelled' ? 'bg-ink-400 ring-ink-100' : t.status === 'collected' ? 'bg-success ring-success-soft' : t.status === 'accepted' ? 'bg-brand-600 ring-brand-50' : 'bg-emergency-600 ring-emergency-50')} />
                  {i < r.timeline.length - 1 ? <span className="w-0.5 flex-1 bg-ink-200" /> : null}
                </div>
                <div className="pb-5">
                  <p className="text-sm font-semibold text-ink-900">{STEP_LABEL[t.status] || t.status}</p>
                  <p className="text-xs text-ink-500">
                    {formatDateTime(t.at)} {BY[t.by] ? `· ${BY[t.by]}` : ''}
                  </p>
                  {t.note ? <p className="mt-1 text-xs text-ink-600">“{t.note}”</p> : null}
                </div>
              </li>
            ))}
          </ol>
        </Card>
      </div>

      {/* Phone: actions stay at the thumb */}
      {open ? (
        <div className="fixed inset-x-0 bottom-16 z-10 flex gap-2 border-t border-ink-100 bg-white/95 px-4 py-3 backdrop-blur lg:hidden">
          {r.status === 'pending' ? (
            <>
              <Button variant="danger" icon={X} className="flex-1" onClick={() => setAction('decline')}>
                Decline
              </Button>
              <Button variant="success" icon={Check} className="flex-[1.4]" onClick={() => setAction('accept')}>
                Accept & reserve
              </Button>
            </>
          ) : (
            <Button variant="dark" className="flex-1" onClick={() => setAction('collect')}>
              Hand over (enter code)
            </Button>
          )}
        </div>
      ) : null}

      {action === 'collect' ? <CollectSheet request={r} onClose={() => setAction(null)} onDone={setR} /> : null}
      {action === 'accept' || action === 'decline' ? <RespondSheet request={r} decision={action} stock={stock} onClose={() => setAction(null)} onDone={setR} /> : null}
    </div>
  )
}
