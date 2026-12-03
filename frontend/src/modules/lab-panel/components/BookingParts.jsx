import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Banknote, CalendarClock, Check, ChevronRight, Clock, FileUp, FlaskConical, Home, Paperclip, Phone, TestTube, UserPlus, XCircle } from 'lucide-react'
import { cn } from '@/lib/cn'
import { labApi } from '../api'
import { usePanel } from '../context/PanelContext'
import { BASE } from '../layout/PanelLayout'
import { Alert, BOOKING_STATUS, Badge, Button, Field, STEPS, Sheet, StatusBadge, formatDay, phoneLink, prettyPhone, rupees, todayIso } from './ui'

/** Five-step progress: booked → collector → collected → processing → report. */
export function StepTrack({ status, className }) {
  const at = BOOKING_STATUS[status]?.step ?? 0
  if (at < 0) return <Badge tone="gray">Cancelled</Badge>
  return (
    <ol className={cn('flex items-center', className)} aria-label="Progress">
      {STEPS.map((s, i) => (
        <li key={s} className="flex flex-1 items-center last:flex-none">
          <div className="flex flex-col items-center gap-1">
            <span className={cn('grid size-7 place-items-center rounded-full text-[11px] font-bold', i < at || at === 4 ? 'bg-success text-white' : i === at ? 'bg-aqua-600 text-white ring-4 ring-aqua-100' : 'bg-ink-200 text-ink-500')}>{i < at || at === 4 ? <Check className="size-3.5" /> : i + 1}</span>
            <span className={cn('hidden text-[11px] font-semibold sm:block', i <= at ? 'text-ink-800' : 'text-ink-400')}>{s}</span>
          </div>
          {i < STEPS.length - 1 ? <span className={cn('mx-1 h-0.5 flex-1 rounded sm:mb-4', i < at ? 'bg-success/50' : 'bg-ink-200')} /> : null}
        </li>
      ))}
    </ol>
  )
}

export const testsLabel = (items = []) => (items.length === 1 ? items[0].name : `${items[0]?.name ?? 'Tests'} +${items.length - 1} more`)

export function PaymentBadge({ b }) {
  if (b.status === 'cancelled') return null
  if (b.payment?.status === 'paid') return <Badge tone="green">Paid · {b.payment.method === 'cash' ? 'cash' : 'online'}</Badge>
  return <Badge tone={b.paymentMethod === 'cash' ? 'amber' : 'gray'}>{b.paymentMethod === 'cash' ? 'Collect cash' : 'Online · due'}</Badge>
}

/** One booking as a tappable card (lists on phones, dashboard, schedule). */
export function BookingCard({ b, showSlot = true, extra }) {
  return (
    <Link to={`${BASE}/bookings/${b.id}`} className="block rounded-2xl border border-ink-100 bg-white p-4 transition hover:border-aqua-200 hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-display font-bold text-ink-900">{b.patient?.name || 'Patient'}</p>
          <p className="text-xs text-ink-500">
            {b.code}
            {b.patient?.age ? ` · ${b.patient.age}y` : ''}
            {b.patient?.gender ? ` · ${b.patient.gender}` : ''}
          </p>
        </div>
        <StatusBadge status={b.status} short />
      </div>
      <p className="mt-2.5 flex items-center gap-1.5 truncate text-sm text-ink-700">
        <TestTube className="size-4 shrink-0 text-aqua-600" /> {testsLabel(b.items)}
      </p>
      {showSlot ? (
        <p className="mt-1 flex items-center gap-1.5 text-sm text-ink-600">
          <Clock className="size-4 shrink-0 text-ink-400" /> {formatDay(b.slotDate)} · {b.slotLabel}
        </p>
      ) : null}
      <p className="mt-1 flex items-center gap-1.5 truncate text-sm text-ink-600">
        <Home className="size-4 shrink-0 text-ink-400" /> {[b.address?.area, b.address?.city].filter(Boolean).join(', ') || b.address?.line}
      </p>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-sm font-bold text-ink-900">{rupees(b.totals?.total)}</span>
          <PaymentBadge b={b} />
        </div>
        {extra ?? (b.agent?.name ? <span className="text-xs text-ink-500">Collector: {b.agent.name}</span> : <ChevronRight className="size-4 text-ink-300" />)}
      </div>
    </Link>
  )
}

/* ------------------------------------------------------------- sheets */

function useBusy() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const run = async (fn) => {
    setBusy(true)
    setError('')
    setFieldErrors({})
    try {
      return await fn()
    } catch (e) {
      setFieldErrors(e.fieldErrors || {})
      if (!Object.keys(e.fieldErrors || {}).length) setError(e.message)
      return undefined
    } finally {
      setBusy(false)
    }
  }
  return { busy, error, fieldErrors, run }
}

export function AssignSheet({ booking, onClose, onDone }) {
  const [list, setList] = useState(null)
  const [pick, setPick] = useState(booking.collectorId || '')
  const { busy, error, fieldErrors, run } = useBusy()
  useEffect(() => {
    labApi
      .collectors(booking.slotDate)
      .then((l) => setList(l.filter((c) => c.active !== false)))
      .catch(() => setList([]))
  }, [booking.slotDate])
  const save = () =>
    run(async () => {
      onDone(await labApi.assign(booking.id, pick), 'Collector assigned — the patient can see who’s coming')
      onClose()
    })
  return (
    <Sheet
      open
      onClose={onClose}
      title="Assign a collector"
      footer={
        <>
          <Button variant="outline" className="flex-1" onClick={onClose}>
            Cancel
          </Button>
          <Button className="flex-1" loading={busy} disabled={!pick} onClick={save} icon={UserPlus}>
            Assign
          </Button>
        </>
      }
    >
      <p className="mb-3 text-sm text-ink-600">
        {formatDay(booking.slotDate)} · {booking.slotLabel} · {[booking.address?.area, booking.address?.city].filter(Boolean).join(', ')}
      </p>
      {list === null ? (
        <p className="py-6 text-center text-sm text-ink-500">Loading your team…</p>
      ) : list.length ? (
        <ul className="space-y-2">
          {list.map((c) => (
            <li key={c.id}>
              <label className={cn('flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition', pick === c.id ? 'border-aqua-500 bg-aqua-50' : 'border-ink-200 hover:bg-ink-50')}>
                <input type="radio" name="collector" className="size-4 accent-aqua-600" checked={pick === c.id} onChange={() => setPick(c.id)} />
                <span className="grid size-9 place-items-center rounded-full bg-ink-100 text-sm font-bold text-ink-700">{c.name[0]}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-ink-900">{c.name}</span>
                  <span className="block text-xs text-ink-500">{prettyPhone(c.phone)}</span>
                </span>
                <Badge tone={c.bookingsOnDay ? 'blue' : 'gray'}>{c.bookingsOnDay} that day</Badge>
              </label>
            </li>
          ))}
        </ul>
      ) : (
        <Alert tone="info">
          You haven’t added any collectors yet.{' '}
          <Link className="font-bold underline" to={`${BASE}/schedule?tab=team`} onClick={onClose}>
            Add your collection team
          </Link>
        </Alert>
      )}
      {fieldErrors.collectorId ? <p className="mt-2 text-xs font-medium text-emergency-700">{fieldErrors.collectorId}</p> : null}
      {error ? <Alert className="mt-3">{error}</Alert> : null}
    </Sheet>
  )
}

export function RescheduleSheet({ booking, onClose, onDone }) {
  const [date, setDate] = useState(booking.slotDate < todayIso() ? todayIso() : booking.slotDate)
  const [slots, setSlots] = useState(null)
  const [slot, setSlot] = useState('')
  const { busy, error, fieldErrors, run } = useBusy()
  useEffect(() => {
    setSlots(null)
    labApi
      .slots(date)
      .then(setSlots)
      .catch(() => setSlots([]))
  }, [date])
  const save = () =>
    run(async () => {
      onDone(await labApi.reschedule(booking.id, { slotDate: date, slot }), 'Rescheduled — the patient has been told')
      onClose()
    })
  return (
    <Sheet
      open
      onClose={onClose}
      title="Reschedule collection"
      footer={
        <>
          <Button variant="outline" className="flex-1" onClick={onClose}>
            Cancel
          </Button>
          <Button className="flex-1" loading={busy} disabled={!slot} onClick={save} icon={CalendarClock}>
            Move booking
          </Button>
        </>
      }
    >
      <p className="mb-3 text-sm text-ink-600">
        Now: {formatDay(booking.slotDate)} · {booking.slotLabel}
      </p>
      <Field label="New date" type="date" name="newDate" min={todayIso()} value={date} onChange={(e) => (setDate(e.target.value), setSlot(''))} error={fieldErrors.slotDate} />
      <p className="mt-4 mb-2 text-sm font-semibold text-ink-800">Time slot</p>
      {slots === null ? (
        <p className="text-sm text-ink-500">Loading slots…</p>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          {slots.map((s) => (
            <button
              key={s.id}
              type="button"
              disabled={s.left < 1}
              onClick={() => setSlot(s.id)}
              className={cn('rounded-xl border px-3 py-2.5 text-left transition disabled:cursor-not-allowed disabled:opacity-40', slot === s.id ? 'border-aqua-500 bg-aqua-50' : 'border-ink-200 hover:bg-ink-50')}
            >
              <span className="block text-sm font-semibold text-ink-900">{s.label}</span>
              <span className="block text-xs text-ink-500">{s.left < 1 ? 'Full' : `${s.left} of ${s.capacity} free`}</span>
            </button>
          ))}
        </div>
      )}
      {fieldErrors.slot ? <p className="mt-2 text-xs font-medium text-emergency-700">{fieldErrors.slot}</p> : null}
      {error ? <Alert className="mt-3">{error}</Alert> : null}
    </Sheet>
  )
}

export function CancelSheet({ booking, onClose, onDone }) {
  const [reason, setReason] = useState('')
  const { busy, error, fieldErrors, run } = useBusy()
  const save = () =>
    run(async () => {
      onDone(await labApi.cancel(booking.id, reason), 'Booking cancelled — the patient has been told')
      onClose()
    })
  return (
    <Sheet
      open
      onClose={onClose}
      title={`Cancel ${booking.code}?`}
      footer={
        <>
          <Button variant="outline" className="flex-1" onClick={onClose}>
            Keep booking
          </Button>
          <Button variant="danger" className="flex-1" loading={busy} onClick={save} icon={XCircle}>
            Cancel booking
          </Button>
        </>
      }
    >
      <p className="mb-3 text-sm text-ink-600">The patient is notified with your reason.{booking.payment?.status === 'paid' && booking.payment.method === 'online' ? ' Lifeline 360 will refund their online payment.' : ''}</p>
      <Field as="textarea" rows={3} label="Reason" required name="cancelReason" value={reason} onChange={(e) => setReason(e.target.value)} error={fieldErrors.reason} placeholder="e.g. No collector available in this area on that day" />
      {error ? <Alert className="mt-3">{error}</Alert> : null}
    </Sheet>
  )
}

export function ReportSheet({ booking, onClose, onDone }) {
  const [file, setFile] = useState(null)
  const [note, setNote] = useState(booking.reportNote || '')
  const { busy, error, fieldErrors, run } = useBusy()
  const replacing = booking.hasReport
  const save = () =>
    run(async () => {
      onDone(await labApi.uploadReport(booking.id, file, note), replacing ? 'Report replaced — the patient sees the new one' : 'Report delivered — the patient can open it in the app')
      onClose()
    })
  return (
    <Sheet
      open
      onClose={onClose}
      title={replacing ? 'Replace report' : 'Upload report'}
      footer={
        <>
          <Button variant="outline" className="flex-1" onClick={onClose}>
            Cancel
          </Button>
          <Button className="flex-1" loading={busy} disabled={!file} onClick={save} icon={FileUp}>
            {replacing ? 'Replace' : 'Upload & deliver'}
          </Button>
        </>
      }
    >
      <p className="mb-3 text-sm text-ink-600">
        {booking.patient?.name} · {testsLabel(booking.items)}
      </p>
      <label className={cn('flex cursor-pointer flex-col items-center rounded-2xl border-2 border-dashed px-4 py-7 text-center transition', file ? 'border-success/50 bg-success-soft' : fieldErrors.file ? 'border-emergency-300 bg-emergency-50' : 'border-ink-200 hover:border-ink-300 hover:bg-ink-50')}>
        <input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => setFile(e.target.files?.[0] || null)} />
        {file ? <Paperclip className="size-6 text-success" /> : <FileUp className="size-6 text-ink-400" />}
        <span className="mt-2 text-sm font-semibold text-ink-800">{file ? file.name : 'Choose the signed report (PDF or image)'}</span>
        <span className="mt-0.5 text-xs text-ink-500">{file ? `${(file.size / 1024 / 1024).toFixed(2)} MB` : 'PDF, JPG, PNG or WebP · up to 5 MB'}</span>
      </label>
      {fieldErrors.file ? <p className="mt-2 text-xs font-medium text-emergency-700">{fieldErrors.file}</p> : null}
      <Field className="mt-4" as="textarea" rows={2} label="Note for the patient" name="reportNote" value={note} onChange={(e) => setNote(e.target.value.slice(0, 300))} placeholder="Optional, e.g. HbA1c slightly high — consult your doctor" />
      {error ? <Alert className="mt-3">{error}</Alert> : null}
    </Sheet>
  )
}

/**
 * The next steps for a booking, as buttons. `layout="bar"` for the detail page,
 * `"compact"` for one primary action in lists (render it outside any <Link>).
 */
export function BookingActions({ booking: b, onChange, layout = 'bar' }) {
  const { toast, bump } = usePanel()
  const [sheet, setSheet] = useState('')
  const [busy, setBusy] = useState('')
  const done = (next, msg) => {
    onChange?.(next)
    bump()
    if (msg) toast({ title: msg, tone: 'success' })
  }
  const step = async (key, fn, msg) => {
    setBusy(key)
    try {
      done(await fn(), msg)
    } catch (e) {
      toast({ title: 'Couldn’t update the booking', text: e.message, tone: 'danger' })
    } finally {
      setBusy('')
    }
  }
  const cashDue = b.status !== 'cancelled' && b.status !== 'booked' && b.payment?.status !== 'paid' && b.paymentMethod === 'cash'
  const openReport = async () => {
    setBusy('view')
    try {
      window.open(await labApi.reportUrl(b.id), '_blank', 'noopener')
    } catch (e) {
      toast({ title: 'Couldn’t open the report', text: e.message, tone: 'danger' })
    } finally {
      setBusy('')
    }
  }

  const primary = {
    booked: <Button icon={UserPlus} onClick={() => setSheet('assign')}>Assign collector</Button>,
    agent_assigned: (
      <Button icon={TestTube} loading={busy === 'collected'} onClick={() => step('collected', () => labApi.collected(b.id), 'Marked as collected')}>
        Sample collected
      </Button>
    ),
    sample_collected: (
      <Button icon={FlaskConical} loading={busy === 'processing'} onClick={() => step('processing', () => labApi.processing(b.id), 'Processing started')}>
        Start processing
      </Button>
    ),
    processing: <Button icon={FileUp} onClick={() => setSheet('report')}>Upload report</Button>,
    report_ready: (
      <Button variant="outline" icon={Paperclip} loading={busy === 'view'} onClick={openReport}>
        View report
      </Button>
    ),
  }[b.status]

  const secondary = []
  if (cashDue) secondary.push(<Button key="cash" variant="outline" icon={Banknote} loading={busy === 'cash'} onClick={() => step('cash', () => labApi.cash(b.id), `Cash of ${rupees(b.totals?.total)} recorded`)}>Record cash {rupees(b.totals?.total)}</Button>)
  if (b.status === 'sample_collected') secondary.push(<Button key="report" variant="outline" icon={FileUp} onClick={() => setSheet('report')}>Upload report</Button>)
  if (b.status === 'report_ready') secondary.push(<Button key="replace" variant="ghost" icon={FileUp} onClick={() => setSheet('report')}>Replace report</Button>)
  if (b.status === 'agent_assigned') secondary.push(<Button key="reassign" variant="ghost" icon={UserPlus} onClick={() => setSheet('assign')}>Change collector</Button>)
  if (['booked', 'agent_assigned'].includes(b.status)) {
    secondary.push(<Button key="resched" variant="ghost" icon={CalendarClock} onClick={() => setSheet('reschedule')}>Reschedule</Button>)
    secondary.push(<Button key="cancel" variant="ghost" className="text-emergency-700 hover:bg-emergency-50" icon={XCircle} onClick={() => setSheet('cancel')}>Cancel</Button>)
  }

  const sheets = (
    <>
      {sheet === 'assign' ? <AssignSheet booking={b} onClose={() => setSheet('')} onDone={done} /> : null}
      {sheet === 'reschedule' ? <RescheduleSheet booking={b} onClose={() => setSheet('')} onDone={done} /> : null}
      {sheet === 'cancel' ? <CancelSheet booking={b} onClose={() => setSheet('')} onDone={done} /> : null}
      {sheet === 'report' ? <ReportSheet booking={b} onClose={() => setSheet('')} onDone={done} /> : null}
    </>
  )

  if (layout === 'compact') {
    return (
      <div className="flex flex-wrap gap-2">
        {cashDue && b.status !== 'agent_assigned' ? secondary[0] : primary}
        {sheets}
      </div>
    )
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      {primary}
      {secondary}
      {sheets}
    </div>
  )
}

export function CallLink({ phone, label }) {
  if (!phone) return null
  return (
    <a href={phoneLink(phone)} className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-ink-200 px-3 text-sm font-semibold text-ink-800 hover:bg-ink-50">
      <Phone className="size-4 text-aqua-600" /> {label || prettyPhone(phone)}
    </a>
  )
}
