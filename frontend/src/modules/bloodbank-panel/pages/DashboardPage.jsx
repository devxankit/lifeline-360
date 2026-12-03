import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, ArrowRight, Boxes, CheckCircle2, ChevronRight, Clock, Droplet, Inbox, PackageCheck, Siren } from 'lucide-react'
import { cn } from '@/lib/cn'
import { bankApi } from '../api'
import { usePanel } from '../context/PanelContext'
import { BASE } from '../layout/PanelLayout'
import { Alert, Button, Card, CardHeader, EmptyState, GROUPS, GroupChip, Spinner, UrgencyBadge, groupLabel, timeAgo } from '../components/ui'

function Stat({ icon: Icon, label, value, sub, tone = 'ink', to }) {
  const tones = { red: 'bg-emergency-50 text-emergency-600', blue: 'bg-brand-50 text-brand-600', green: 'bg-success-soft text-success', ink: 'bg-ink-100 text-ink-600' }
  const body = (
    <Card className="h-full p-4 transition hover:shadow-md sm:p-5">
      <div className="flex items-start justify-between">
        <span className={cn('grid size-10 place-items-center rounded-xl', tones[tone])}>
          <Icon className="size-5" aria-hidden />
        </span>
        {to ? <ChevronRight className="size-4 text-ink-300" aria-hidden /> : null}
      </div>
      <p className="mt-3 font-display text-[28px] leading-none font-extrabold text-ink-900 tabular-nums">{value}</p>
      <p className="mt-1.5 text-sm font-semibold text-ink-700">{label}</p>
      {sub ? <p className="mt-0.5 text-xs text-ink-500">{sub}</p> : null}
    </Card>
  )
  return to ? (
    <Link to={to} className="block rounded-2xl focus-visible:outline-2 focus-visible:outline-brand-600">
      {body}
    </Link>
  ) : (
    body
  )
}

/** Requests per day, last 7 days. One series → one hue, no legend; hover/focus shows the exact numbers. */
function WeekChart({ week }) {
  const [hover, setHover] = useState(null)
  const max = Math.max(1, ...week.map((d) => d.requests))
  const day = (iso) => new Intl.DateTimeFormat('en-IN', { weekday: 'short' }).format(new Date(`${iso}T12:00:00`))
  const total = week.reduce((a, d) => a + d.requests, 0)
  return (
    <div>
      <p className="text-sm text-ink-500">
        <span className="font-display text-xl font-extrabold text-ink-900 tabular-nums">{total}</span> requests this week
      </p>
      <div className="relative mt-4 flex h-36 items-end gap-2 border-b border-ink-200" onMouseLeave={() => setHover(null)}>
        {week.map((d, i) => {
          const h = d.requests ? Math.max(6, (d.requests / max) * 100) : 0
          return (
            <button
              key={d.date}
              type="button"
              className="group relative flex h-full flex-1 items-end justify-center focus:outline-none"
              onMouseEnter={() => setHover(i)}
              onFocus={() => setHover(i)}
              onBlur={() => setHover(null)}
              aria-label={`${day(d.date)}: ${d.requests} requests, ${d.units} units`}
            >
              <span className={cn('w-full max-w-9 rounded-t-[4px] transition-colors', hover === i ? 'bg-emergency-700' : 'bg-emergency-500')} style={{ height: `${h}%` }} />
              {hover === i ? (
                <span className="pointer-events-none absolute bottom-full z-10 mb-2 rounded-lg bg-ink-900 px-2.5 py-1.5 text-left text-xs whitespace-nowrap text-white shadow-lg">
                  <span className="block font-semibold">{new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'short' }).format(new Date(`${d.date}T12:00:00`))}</span>
                  <span className="block text-ink-300 tabular-nums">
                    {d.requests} request{d.requests === 1 ? '' : 's'} · {d.units} unit{d.units === 1 ? '' : 's'}
                  </span>
                </span>
              ) : null}
            </button>
          )
        })}
      </div>
      <div className="mt-1.5 flex gap-2">
        {week.map((d) => (
          <span key={d.date} className="flex-1 text-center text-[11px] font-medium text-ink-500">
            {day(d.date)}
          </span>
        ))}
      </div>
      <table className="sr-only">
        <caption>Requests per day, last 7 days</caption>
        <thead>
          <tr>
            <th>Day</th>
            <th>Requests</th>
            <th>Units</th>
          </tr>
        </thead>
        <tbody>
          {week.map((d) => (
            <tr key={d.date}>
              <td>{d.date}</td>
              <td>{d.requests}</td>
              <td>{d.units}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** The eight groups at a glance. Low stock is labelled in words, not colour alone. */
function StockGrid({ stock }) {
  return (
    <div className="grid grid-cols-4 gap-2">
      {GROUPS.map((g) => {
        const n = stock[g] ?? 0
        const level = n === 0 ? 'out' : n <= 3 ? 'low' : 'ok'
        return (
          <div key={g} className={cn('rounded-xl border p-2.5 text-center', level === 'out' ? 'border-emergency-200 bg-emergency-50/60' : level === 'low' ? 'border-warning/30 bg-warning-soft' : 'border-ink-100 bg-white')}>
            <p className="font-display text-sm font-extrabold text-emergency-700">{groupLabel(g)}</p>
            <p className="mt-0.5 font-display text-xl leading-tight font-extrabold text-ink-900 tabular-nums">{n}</p>
            <p className={cn('text-[10px] font-semibold uppercase', level === 'out' ? 'text-emergency-700' : level === 'low' ? 'text-warning' : 'text-ink-400')}>{level === 'out' ? 'Out' : level === 'low' ? 'Low' : 'units'}</p>
          </div>
        )
      })}
    </div>
  )
}

export default function DashboardPage() {
  const { tick, user } = usePanel()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    bankApi
      .overview()
      .then((d) => {
        setData(d)
        setError('')
      })
      .catch((e) => setError(e.message))
  }, [tick])

  if (!data) return error ? <Alert>{error}</Alert> : <Spinner />
  const { counts, today, bank, pending, pendingByUrgency } = data
  const hour = new Date().getHours()
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-ink-500">{new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())}</p>
          <h1 className="font-display text-2xl font-extrabold tracking-tight sm:text-[28px]">
            {greet}
            {user?.name ? `, ${user.name.split(' ').slice(0, 2).join(' ')}` : ''}
          </h1>
        </div>
        <Link to={`${BASE}/inventory`}>
          <Button variant="outline" icon={Boxes}>
            Update stock
          </Button>
        </Link>
      </div>

      {!bank.accepting ? (
        <Alert tone="warning">You’ve paused new requests. Patients still see your stock but can’t request from you. Switch “Taking requests” on in the top bar when you’re ready.</Alert>
      ) : null}

      {pendingByUrgency.Critical ? (
        <Link to={`${BASE}/requests`} className="flex items-center gap-3 rounded-2xl bg-emergency-600 px-4 py-3.5 text-white shadow-lg shadow-emergency-600/20 transition hover:bg-emergency-700">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/15">
            <Siren className="size-5 animate-pulse" aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-display font-bold">
              {pendingByUrgency.Critical} critical request{pendingByUrgency.Critical > 1 ? 's' : ''} waiting
            </span>
            <span className="block text-sm text-emergency-100">Patients need blood within hours. Please respond now.</span>
          </span>
          <ArrowRight className="size-5 shrink-0" aria-hidden />
        </Link>
      ) : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat icon={Inbox} tone="red" label="Awaiting response" value={counts.pending} sub={counts.pending ? `${pendingByUrgency.Critical} critical · ${pendingByUrgency.Urgent} urgent` : 'All caught up'} to={`${BASE}/requests`} />
        <Stat icon={Clock} tone="blue" label="Reserved, to collect" value={counts.accepted} sub={`${today.unitsReserved} units reserved today`} to={`${BASE}/requests?tab=accepted`} />
        <Stat icon={PackageCheck} tone="green" label="Collected today" value={today.collected} sub={`${counts.collected} collected in total`} to={`${BASE}/history`} />
        <Stat icon={Droplet} tone="ink" label="Units in stock" value={data.totalUnits} sub={data.lowStock.length ? `${data.lowStock.length} group${data.lowStock.length > 1 ? 's' : ''} low or out` : 'All groups stocked'} to={`${BASE}/inventory`} />
      </div>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader
            title="Needs your response"
            description="Critical first, then oldest"
            action={
              <Link to={`${BASE}/requests`} className="text-sm font-semibold text-emergency-700 hover:underline">
                View all
              </Link>
            }
          />
          {pending.length ? (
            <ul className="divide-y divide-ink-100">
              {pending.map((r) => (
                <li key={r.id}>
                  <Link to={`${BASE}/requests/${r.id}`} className="flex items-center gap-3 px-4 py-3.5 transition hover:bg-ink-50 sm:px-5">
                    <GroupChip group={r.group} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-ink-900">
                          {r.units} × {r.component}
                        </p>
                        <UrgencyBadge urgency={r.urgency} />
                      </div>
                      <p className="truncate text-xs text-ink-500">
                        {r.patient} · {r.hospital} · {timeAgo(r.createdAt)}
                      </p>
                    </div>
                    {(bank.stock[r.group] ?? 0) < r.units ? (
                      <span className="hidden items-center gap-1 text-xs font-semibold text-warning sm:flex">
                        <AlertTriangle className="size-3.5" /> Short
                      </span>
                    ) : null}
                    <ChevronRight className="size-4 shrink-0 text-ink-300" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={CheckCircle2} title="No requests waiting" text="New requests appear here instantly and you’ll get a notification." />
          )}
        </Card>

        <div className="space-y-5">
          <Card>
            <CardHeader
              title="Stock by blood group"
              description={`Updated ${timeAgo(bank.stockUpdatedAt)}`}
              action={
                <Link to={`${BASE}/inventory`} className="text-sm font-semibold text-emergency-700 hover:underline">
                  Edit
                </Link>
              }
            />
            <div className="p-4 sm:p-5">
              <StockGrid stock={bank.stock} />
            </div>
          </Card>
          <Card>
            <CardHeader title="Requests, last 7 days" />
            <div className="p-4 sm:p-5">
              <WeekChart week={data.week} />
            </div>
          </Card>
        </div>
      </div>
    </div>
  )
}
