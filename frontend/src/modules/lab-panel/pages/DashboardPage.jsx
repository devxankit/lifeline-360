import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, CalendarClock, ClipboardList, FileText, FlaskConical, IndianRupee, Plus, TestTube, Truck, UserPlus, Users, Wallet } from 'lucide-react'
import { cn } from '@/lib/cn'
import { labApi } from '../api'
import { usePanel } from '../context/PanelContext'
import { BASE } from '../layout/PanelLayout'
import { BookingCard } from '../components/BookingParts'
import { Alert, Button, Card, CardHeader, EmptyState, Spinner, formatDay, rupees } from '../components/ui'

function Kpi({ icon: Icon, label, value, sub, tone = 'aqua', to }) {
  const tones = { aqua: 'bg-aqua-50 text-aqua-700', amber: 'bg-warning-soft text-warning', blue: 'bg-brand-50 text-brand-700', green: 'bg-success-soft text-success' }
  const body = (
    <Card className="h-full p-4 transition hover:shadow-md">
      <div className="flex items-center justify-between">
        <span className={cn('grid size-10 place-items-center rounded-xl', tones[tone])}>
          <Icon className="size-5" aria-hidden />
        </span>
        {to ? <ArrowRight className="size-4 text-ink-300" /> : null}
      </div>
      <p className="mt-3 font-display text-2xl font-extrabold tracking-tight text-ink-900 tabular-nums sm:text-[28px]">{value}</p>
      <p className="text-sm font-semibold text-ink-700">{label}</p>
      {sub ? <p className="mt-0.5 text-xs text-ink-500">{sub}</p> : null}
    </Card>
  )
  return to ? (
    <Link to={to} className="block">
      {body}
    </Link>
  ) : (
    body
  )
}

const PIPELINE = [
  { key: 'booked', label: 'New', tab: 'new', color: 'bg-warning' },
  { key: 'agent_assigned', label: 'To collect', tab: 'to_collect', color: 'bg-brand-500' },
  { key: 'sample_collected', label: 'Collected', tab: 'in_lab', color: 'bg-aqua-400' },
  { key: 'processing', label: 'Processing', tab: 'in_lab', color: 'bg-aqua-600' },
  { key: 'report_ready', label: 'Reports delivered', tab: 'completed', color: 'bg-success' },
]

export default function DashboardPage() {
  const { tick, reg } = usePanel()
  const [d, setD] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    labApi
      .dashboard()
      .then((x) => (setD(x), setError('')))
      .catch((e) => setError(e.message))
  }, [tick])

  if (!d) return error ? <Alert>{error}</Alert> : <Spinner />
  const hour = new Date().getHours()
  const hello = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
  const totalActive = PIPELINE.reduce((s, p) => s + (d.counts[p.key] || 0), 0)
  const homeOff = reg?.partner?.details?.homeCollection === false

  return (
    <>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-aqua-700">{hello}</p>
          <h1 className="font-display text-2xl font-extrabold tracking-tight sm:text-[28px]">{d.name}</h1>
          <p className="mt-1 text-sm text-ink-500">
            {formatDay(d.today.date)} · {d.today.total ? `${d.today.total} collection${d.today.total === 1 ? '' : 's'} today` : 'No collections today'}
          </p>
        </div>
        <div className="flex gap-2">
          <Link to={`${BASE}/schedule`}>
            <Button variant="outline" icon={CalendarClock}>
              Today’s schedule
            </Button>
          </Link>
          <Link to={`${BASE}/tests`} className="hidden sm:block">
            <Button icon={Plus}>Add test</Button>
          </Link>
        </div>
      </div>

      {homeOff ? (
        <Alert tone="warning" className="mb-4">
          Home collection is paused — patients can’t book your tests.{' '}
          <Link to={`${BASE}/profile`} className="font-bold underline">
            Turn it on
          </Link>
        </Alert>
      ) : null}
      {d.catalogue.live === 0 ? (
        <Card className="mb-5 overflow-hidden">
          <div className="flex flex-col gap-4 bg-gradient-to-r from-aqua-50 to-white p-5 sm:flex-row sm:items-center">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-aqua-600 text-white">
              <FlaskConical className="size-6" />
            </span>
            <div className="flex-1">
              <p className="font-display text-lg font-bold">Add your first tests to go live</p>
              <p className="text-sm text-ink-600">Patients see your lab in the Lifeline 360 app as soon as you list a test or package with your price.</p>
            </div>
            <Link to={`${BASE}/tests`}>
              <Button icon={Plus}>Add tests & packages</Button>
            </Link>
          </div>
        </Card>
      ) : null}
      {d.collectors === 0 ? (
        <Alert tone="info" className="mb-5">
          Add the phlebotomists who collect samples so you can assign them to bookings.{' '}
          <Link to={`${BASE}/schedule?tab=team`} className="font-bold underline">
            Add collection team
          </Link>
        </Alert>
      ) : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi icon={UserPlus} tone="amber" label="Need a collector" value={d.counts.booked} sub={`${d.today.unassigned} of them today`} to={`${BASE}/bookings?status=new`} />
        <Kpi icon={Truck} tone="blue" label="To collect" value={d.counts.agent_assigned} sub="Collector assigned" to={`${BASE}/bookings?status=to_collect`} />
        <Kpi icon={TestTube} label="In the lab" value={d.counts.sample_collected + d.counts.processing} sub="Report pending" to={`${BASE}/reports`} />
        <Kpi icon={FileText} tone="green" label="Reports this month" value={d.month.reports} sub={`${d.counts.report_ready} delivered in all`} to={`${BASE}/reports?status=ready`} />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <Card>
          <CardHeader
            title="Today’s collections"
            description={d.today.total ? `${d.today.collected} of ${d.today.total} collected` : 'Nothing booked for today yet'}
            action={
              <Link to={`${BASE}/schedule`} className="text-sm font-semibold text-aqua-700">
                Full schedule
              </Link>
            }
          />
          <div className="p-4 sm:p-5">
            {d.todaySchedule.length ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {d.todaySchedule.slice(0, 6).map((b) => (
                  <BookingCard key={b.id} b={b} showSlot={false} extra={<span className="text-xs font-semibold text-ink-600">{b.slotLabel}</span>} />
                ))}
              </div>
            ) : (
              <EmptyState icon={CalendarClock} title="No collections today" text="New bookings for today will appear here as patients book." />
            )}
          </div>
        </Card>

        <div className="space-y-5">
          <Card>
            <CardHeader title="Booking pipeline" description={`${d.counts.total} bookings in all · ${d.counts.cancelled} cancelled`} />
            <div className="space-y-3 p-4 sm:p-5">
              {totalActive ? (
                <div className="flex h-2.5 overflow-hidden rounded-full bg-ink-100">
                  {PIPELINE.map((p) => (d.counts[p.key] ? <span key={p.key} className={p.color} style={{ width: `${(d.counts[p.key] / totalActive) * 100}%` }} /> : null))}
                </div>
              ) : null}
              <ul className="space-y-1">
                {PIPELINE.map((p) => (
                  <li key={p.key}>
                    <Link to={`${BASE}/bookings?status=${p.tab}`} className="flex items-center gap-2.5 rounded-lg px-1 py-1.5 text-sm hover:bg-ink-50">
                      <span className={cn('size-2.5 rounded-full', p.color)} />
                      <span className="flex-1 text-ink-700">{p.label}</span>
                      <span className="font-bold text-ink-900 tabular-nums">{d.counts[p.key]}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </Card>
          <Card>
            <CardHeader title="Earnings" description="Your share after Lifeline 360’s commission" action={<Link to={`${BASE}/payments`} className="text-sm font-semibold text-aqua-700">Details</Link>} />
            <div className="grid grid-cols-2 gap-3 p-4 sm:p-5">
              <div>
                <p className="flex items-center gap-1 text-xs font-semibold text-ink-500 uppercase">
                  <IndianRupee className="size-3.5" /> This month
                </p>
                <p className="mt-1 font-display text-xl font-extrabold tabular-nums">{rupees(d.month.earned)}</p>
                <p className="text-xs text-ink-500">from {rupees(d.month.gross)} billed</p>
              </div>
              <div>
                <p className="flex items-center gap-1 text-xs font-semibold text-ink-500 uppercase">
                  <Wallet className="size-3.5" /> Balance
                </p>
                <p className={cn('mt-1 font-display text-xl font-extrabold tabular-nums', d.balance < 0 ? 'text-emergency-700' : 'text-ink-900')}>{rupees(d.balance)}</p>
                <p className="text-xs text-ink-500">{d.balance < 0 ? 'Commission on cash you hold' : 'Due to you on next payout'}</p>
              </div>
            </div>
          </Card>
          <div className="grid grid-cols-3 gap-3">
            {[
              { to: 'tests', icon: TestTube, label: `${d.catalogue.tests} tests`, sub: `${d.catalogue.packages} packages` },
              { to: 'schedule?tab=team', icon: Users, label: `${d.collectors} collectors`, sub: 'Team' },
              { to: 'bookings', icon: ClipboardList, label: `${d.counts.total} bookings`, sub: 'All time' },
            ].map((x) => (
              <Link key={x.to} to={`${BASE}/${x.to}`} className="rounded-2xl border border-ink-100 bg-white p-3 text-center transition hover:shadow-md">
                <x.icon className="mx-auto size-5 text-aqua-600" />
                <p className="mt-1.5 text-sm font-bold text-ink-900">{x.label}</p>
                <p className="text-[11px] text-ink-500">{x.sub}</p>
              </Link>
            ))}
          </div>
        </div>
      </div>

      <Card className="mt-5">
        <CardHeader title="Latest bookings" action={<Link to={`${BASE}/bookings`} className="text-sm font-semibold text-aqua-700">See all</Link>} />
        <div className="p-4 sm:p-5">
          {d.recent.length ? (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {d.recent.map((b) => (
                <BookingCard key={b.id} b={b} />
              ))}
            </div>
          ) : (
            <EmptyState icon={ClipboardList} title="No bookings yet" text="When a patient books your tests for home collection, it shows up here instantly." />
          )}
        </div>
      </Card>
    </>
  )
}
