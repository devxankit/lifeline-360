import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { CalendarClock, ChevronLeft, ChevronRight, Pencil, Phone, Plus, Trash2, UserPlus, Users } from 'lucide-react'
import { cn } from '@/lib/cn'
import { labApi } from '../api'
import { usePanel } from '../context/PanelContext'
import { BASE } from '../layout/PanelLayout'
import { AssignSheet, testsLabel } from '../components/BookingParts'
import { Alert, Badge, Button, Card, CardHeader, EmptyState, Field, PageTitle, Segmented, Sheet, Spinner, StatusBadge, Toggle, phoneLink, prettyPhone, todayIso } from '../components/ui'

const shift = (iso, n) => {
  const d = new Date(`${iso}T00:00:00`)
  d.setDate(d.getDate() + n)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const dayParts = (iso) => {
  const d = new Date(`${iso}T00:00:00`)
  return { wd: d.toLocaleDateString('en-IN', { weekday: 'short' }), day: d.getDate(), mon: d.toLocaleDateString('en-IN', { month: 'short' }) }
}

function DayPlan() {
  const { tick, bump, toast } = usePanel()
  const [date, setDate] = useState(todayIso())
  const [start, setStart] = useState(todayIso())
  const [d, setD] = useState(null)
  const [assigning, setAssigning] = useState(null)
  useEffect(() => {
    setD(null)
    labApi
      .schedule(date)
      .then(setD)
      .catch((e) => toast({ title: 'Couldn’t load the schedule', text: e.message, tone: 'danger' }))
  }, [date, tick, toast])
  const [weekCounts, setWeekCounts] = useState({})
  useEffect(() => {
    labApi
      .schedule(start)
      .then((x) => setWeekCounts(Object.fromEntries(x.week.map((w) => [w.date, w.bookings]))))
      .catch(() => {})
  }, [start, tick])

  const days = [...Array(7)].map((_, i) => shift(start, i))
  const total = d?.slots.reduce((s, x) => s + x.bookings.length, 0) ?? 0
  const unassigned = d?.slots.reduce((s, x) => s + x.bookings.filter((b) => b.status === 'booked').length, 0) ?? 0

  return (
    <>
      <Card className="mb-4 p-3">
        <div className="flex items-center gap-2">
          <Button size="sm" variant="ghost" aria-label="Previous week" onClick={() => setStart(shift(start, -7))}>
            <ChevronLeft className="size-4" />
          </Button>
          <div className="grid flex-1 grid-cols-7 gap-1">
            {days.map((iso) => {
              const p = dayParts(iso)
              const on = iso === date
              return (
                <button key={iso} type="button" onClick={() => setDate(iso)} className={cn('flex flex-col items-center rounded-xl py-2 transition', on ? 'bg-aqua-600 text-white shadow-sm' : 'hover:bg-ink-50')}>
                  <span className={cn('text-[11px] font-semibold uppercase', on ? 'text-aqua-100' : 'text-ink-500')}>{p.wd}</span>
                  <span className="font-display text-lg leading-tight font-extrabold">{p.day}</span>
                  <span className={cn('mt-0.5 min-w-5 rounded-full px-1 text-[10px] font-bold tabular-nums', on ? 'bg-white/20' : weekCounts[iso] ? 'bg-aqua-50 text-aqua-700' : 'text-ink-300')}>{weekCounts[iso] || '·'}</span>
                </button>
              )
            })}
          </div>
          <Button size="sm" variant="ghost" aria-label="Next week" onClick={() => setStart(shift(start, 7))}>
            <ChevronRight className="size-4" />
          </Button>
        </div>
      </Card>

      {!d ? (
        <Spinner />
      ) : (
        <>
          <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
            <Badge tone="aqua">{total} collections</Badge>
            {unassigned ? <Badge tone="amber">{unassigned} need a collector</Badge> : total ? <Badge tone="green">All assigned</Badge> : null}
            <span className="text-ink-500">{d.collectors.length} collectors active</span>
          </div>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {d.slots.map((s) => (
              <Card key={s.id}>
                <div className="border-b border-ink-100 px-4 py-3">
                  <div className="flex items-center justify-between">
                    <p className="font-display font-bold text-ink-900">{s.label}</p>
                    <span className="text-xs font-semibold text-ink-500 tabular-nums">
                      {s.booked}/{s.capacity}
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink-100">
                    <span className={cn('block h-full rounded-full', s.left === 0 ? 'bg-emergency-500' : 'bg-aqua-500')} style={{ width: `${Math.min(100, (s.booked / s.capacity) * 100)}%` }} />
                  </div>
                </div>
                <ul className="divide-y divide-ink-100">
                  {s.bookings.length ? (
                    s.bookings.map((b) => (
                      <li key={b.id} className="px-4 py-3">
                        <div className="flex items-start justify-between gap-2">
                          <Link to={`${BASE}/bookings/${b.id}`} className="min-w-0">
                            <p className="truncate text-sm font-semibold text-ink-900 hover:text-aqua-700">{b.patient?.name}</p>
                            <p className="truncate text-xs text-ink-500">
                              {b.code} · {testsLabel(b.items)}
                            </p>
                            <p className="truncate text-xs text-ink-500">{[b.address?.area, b.address?.city].filter(Boolean).join(', ')}</p>
                          </Link>
                          <StatusBadge status={b.status} short />
                        </div>
                        <div className="mt-2 flex items-center justify-between gap-2">
                          {b.agent?.name ? (
                            <span className="text-xs font-medium text-ink-600">Collector: {b.agent.name}</span>
                          ) : (
                            <span className="text-xs font-semibold text-warning">No collector yet</span>
                          )}
                          {['booked', 'agent_assigned'].includes(b.status) ? (
                            <Button size="sm" variant={b.status === 'booked' ? 'primary' : 'ghost'} icon={UserPlus} onClick={() => setAssigning(b)}>
                              {b.status === 'booked' ? 'Assign' : 'Change'}
                            </Button>
                          ) : null}
                        </div>
                      </li>
                    ))
                  ) : (
                    <li className="px-4 py-6 text-center text-xs text-ink-400">No bookings in this slot</li>
                  )}
                </ul>
              </Card>
            ))}
          </div>
        </>
      )}
      {assigning ? <AssignSheet booking={assigning} onClose={() => setAssigning(null)} onDone={(_, msg) => (bump(), toast({ title: msg, tone: 'success' }))} /> : null}
    </>
  )
}

function CollectorSheet({ collector, onClose, onSaved }) {
  const [f, setF] = useState({ name: collector?.name || '', phone: collector?.phone || '', active: collector?.active ?? true })
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const save = async () => {
    setBusy(true)
    setErrors({})
    try {
      onSaved(collector ? await labApi.updateCollector(collector.id, f) : await labApi.addCollector(f))
      onClose()
    } catch (e) {
      setErrors({ ...e.fieldErrors, _form: Object.keys(e.fieldErrors || {}).length ? '' : e.message })
    } finally {
      setBusy(false)
    }
  }
  return (
    <Sheet
      open
      onClose={onClose}
      title={collector ? 'Edit collector' : 'Add a collector'}
      footer={
        <>
          <Button variant="outline" className="flex-1" onClick={onClose}>
            Cancel
          </Button>
          <Button className="flex-1" loading={busy} onClick={save}>
            Save
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Full name" required name="collectorName" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} error={errors.name} />
        <Field label="Mobile number" required name="collectorPhone" inputMode="numeric" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value.replace(/\D/g, '').slice(0, 10) })} error={errors.phone} hint="Shared with the patient once assigned" />
        <div className="flex items-center justify-between rounded-xl border border-ink-100 p-3">
          <span>
            <span className="block text-sm font-semibold">Available for bookings</span>
            <span className="block text-xs text-ink-500">Turn off while on leave</span>
          </span>
          <Toggle checked={f.active} onChange={(active) => setF({ ...f, active })} label="Available for bookings" />
        </div>
        {errors._form ? <Alert>{errors._form}</Alert> : null}
      </div>
    </Sheet>
  )
}

function Team() {
  const { toast } = usePanel()
  const [list, setList] = useState(null)
  const [editing, setEditing] = useState(undefined)
  const load = () =>
    labApi
      .collectors()
      .then(setList)
      .catch((e) => toast({ title: 'Couldn’t load your team', text: e.message, tone: 'danger' }))
  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const remove = async (c) => {
    if (!window.confirm(`Remove ${c.name} from your collection team?`)) return
    try {
      await labApi.removeCollector(c.id)
      toast({ title: `${c.name} removed`, tone: 'success' })
      load()
    } catch (e) {
      toast({ title: 'Couldn’t remove', text: e.message, tone: 'danger' })
    }
  }
  return (
    <Card>
      <CardHeader
        title="Collection team"
        description="Phlebotomists who visit patients’ homes. Assign them to bookings from the schedule."
        action={
          <Button size="sm" icon={Plus} onClick={() => setEditing(null)}>
            Add
          </Button>
        }
      />
      {!list ? (
        <Spinner />
      ) : list.length ? (
        <ul className="divide-y divide-ink-100">
          {list.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center gap-3 px-4 py-3 sm:px-5">
              <span className={cn('grid size-10 place-items-center rounded-full font-bold', c.active !== false ? 'bg-aqua-50 text-aqua-700' : 'bg-ink-100 text-ink-400')}>{c.name[0]}</span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-ink-900">
                  {c.name} {c.active === false ? <Badge>On leave</Badge> : null}
                </p>
                <a href={phoneLink(c.phone)} className="inline-flex items-center gap-1 text-xs text-ink-500 hover:text-aqua-700">
                  <Phone className="size-3" /> {prettyPhone(c.phone)}
                </a>
              </div>
              <Badge tone={c.bookingsOnDay ? 'blue' : 'gray'}>{c.bookingsOnDay} today</Badge>
              <div className="flex gap-1">
                <Button size="sm" variant="ghost" icon={Pencil} onClick={() => setEditing(c)} aria-label={`Edit ${c.name}`} />
                <Button size="sm" variant="ghost" className="text-emergency-700" icon={Trash2} onClick={() => remove(c)} aria-label={`Remove ${c.name}`} />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState icon={Users} title="No collectors yet" text="Add the people who collect samples so you can assign them to bookings." action={<Button icon={Plus} onClick={() => setEditing(null)}>Add collector</Button>} />
      )}
      {editing !== undefined ? <CollectorSheet collector={editing} onClose={() => setEditing(undefined)} onSaved={() => (load(), toast({ title: 'Collection team updated', tone: 'success' }))} /> : null}
    </Card>
  )
}

export default function SchedulePage() {
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') === 'team' ? 'team' : 'plan'
  return (
    <>
      <PageTitle title="Collection schedule" description="Plan each day’s home visits slot by slot and manage your collection team." />
      <Segmented
        className="mb-4 w-fit"
        value={tab}
        onChange={(k) => setParams(k === 'team' ? { tab: 'team' } : {}, { replace: true })}
        options={[
          { key: 'plan', label: <span className="flex items-center gap-1.5"><CalendarClock className="size-4" /> Day plan</span> },
          { key: 'team', label: <span className="flex items-center gap-1.5"><Users className="size-4" /> Collection team</span> },
        ]}
      />
      {tab === 'team' ? <Team /> : <DayPlan />}
    </>
  )
}
