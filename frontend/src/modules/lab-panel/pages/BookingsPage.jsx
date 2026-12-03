import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { CalendarDays, ChevronLeft, ChevronRight, ClipboardList, Search, X } from 'lucide-react'
import { labApi } from '../api'
import { usePanel } from '../context/PanelContext'
import { BASE } from '../layout/PanelLayout'
import { BookingActions, BookingCard, PaymentBadge, testsLabel } from '../components/BookingParts'
import { Alert, Button, Card, EmptyState, PageTitle, Segmented, Spinner, StatusBadge, formatDay, prettyPhone, rupees, todayIso } from '../components/ui'

const TABS = [
  { key: 'active', label: 'All active' },
  { key: 'new', label: 'New' },
  { key: 'to_collect', label: 'To collect' },
  { key: 'in_lab', label: 'In lab' },
  { key: 'completed', label: 'Completed' },
  { key: 'cancelled', label: 'Cancelled' },
  { key: 'all', label: 'All' },
]

export default function BookingsPage() {
  const { tick } = usePanel()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const status = params.get('status') || 'active'
  const date = params.get('date') || ''
  const page = Number(params.get('page') || 1)
  const [search, setSearch] = useState(params.get('search') || '')
  const [res, setRes] = useState(null)
  const [error, setError] = useState('')

  const update = (patch) => {
    const next = new URLSearchParams(params)
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v)
      else next.delete(k)
    }
    if (!('page' in patch)) next.delete('page')
    setParams(next, { replace: true })
  }

  useEffect(() => {
    const t = setTimeout(() => {
      if (search !== (params.get('search') || '')) update({ search })
    }, 350)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search])

  useEffect(() => {
    labApi
      .bookings({ status: status === 'all' ? '' : status, date, page, limit: 20, search: params.get('search') || '', sort: status === 'completed' || status === 'cancelled' || status === 'all' ? '-createdAt' : 'slotDate' })
      .then((r) => (setRes(r), setError('')))
      .catch((e) => setError(e.message))
  }, [status, date, page, params, tick])

  const counts = res?.meta?.counts || {}
  const replace = (next) => setRes((r) => ({ ...r, data: r.data.map((b) => (b.id === next.id ? { ...b, ...next } : b)) }))

  return (
    <>
      <PageTitle title="Bookings" description="Every home-collection booking for your lab, from new to report delivered." />
      <Segmented className="mb-4" value={status} onChange={(k) => update({ status: k === 'active' ? '' : k })} options={TABS.map((t) => ({ ...t, count: ['new', 'to_collect', 'in_lab'].includes(t.key) ? counts[t.key] : 0 }))} />
      <div className="mb-4 flex flex-col gap-2 sm:flex-row">
        <label className="flex h-11 flex-1 items-center gap-2 rounded-xl border border-ink-200 bg-white px-3 focus-within:border-aqua-500 focus-within:ring-3 focus-within:ring-aqua-100">
          <Search className="size-4 text-ink-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search booking code, patient, customer name or phone" className="h-full flex-1 bg-transparent text-sm outline-none" aria-label="Search bookings" />
          {search ? (
            <button type="button" onClick={() => setSearch('')} aria-label="Clear search">
              <X className="size-4 text-ink-400" />
            </button>
          ) : null}
        </label>
        <div className="flex gap-2">
          <label className="flex h-11 items-center gap-2 rounded-xl border border-ink-200 bg-white px-3">
            <CalendarDays className="size-4 text-ink-400" />
            <input type="date" value={date} onChange={(e) => update({ date: e.target.value })} className="bg-transparent text-sm outline-none" aria-label="Collection date" />
          </label>
          {date ? (
            <Button variant="ghost" onClick={() => update({ date: '' })}>
              Any date
            </Button>
          ) : (
            <Button variant="outline" onClick={() => update({ date: todayIso() })}>
              Today
            </Button>
          )}
        </div>
      </div>

      {error ? <Alert className="mb-4">{error}</Alert> : null}
      {!res ? (
        <Spinner />
      ) : !res.data.length ? (
        <Card>
          <EmptyState icon={ClipboardList} title="No bookings here" text={params.get('search') || date ? 'Try a different search or date.' : 'Bookings in this stage will appear here.'} />
        </Card>
      ) : (
        <>
          {/* Phones: cards */}
          <div className="grid gap-3 md:hidden">
            {res.data.map((b) => (
              <div key={b.id}>
                <BookingCard b={b} />
                {b.status !== 'cancelled' && b.status !== 'report_ready' ? (
                  <div className="-mt-2 rounded-b-2xl border border-t-0 border-ink-100 bg-ink-50/60 px-4 pt-4 pb-3">
                    <BookingActions booking={b} onChange={replace} layout="compact" />
                  </div>
                ) : null}
              </div>
            ))}
          </div>
          {/* Tablets & desktop: table */}
          <Card className="hidden overflow-hidden md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-ink-100 bg-ink-50/70 text-xs font-semibold tracking-wide text-ink-500 uppercase">
                  <tr>
                    <th className="px-4 py-3">Booking</th>
                    <th className="px-4 py-3">Patient / customer</th>
                    <th className="px-4 py-3">Collection</th>
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Next step</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-100">
                  {res.data.map((b) => (
                    <tr key={b.id} className="cursor-pointer align-top transition hover:bg-aqua-50/30" onClick={(e) => !e.target.closest('button,a,[role=dialog]') && navigate(`${BASE}/bookings/${b.id}`)}>
                      <td className="px-4 py-3">
                        <Link to={`${BASE}/bookings/${b.id}`} className="font-semibold text-ink-900 hover:text-aqua-700">
                          {b.code}
                        </Link>
                        <p className="max-w-[220px] truncate text-xs text-ink-500">{testsLabel(b.items)}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-ink-900">
                          {b.patient?.name}
                          <span className="font-normal text-ink-500">{b.patient?.age ? ` · ${b.patient.age}y` : ''}</span>
                        </p>
                        <p className="text-xs text-ink-500">
                          {b.customer?.name} · {prettyPhone(b.customer?.phone)}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-ink-800">{formatDay(b.slotDate)}</p>
                        <p className="text-xs text-ink-500">{b.slotLabel}</p>
                        <p className="max-w-[180px] truncate text-xs text-ink-500">{[b.address?.area, b.address?.city].filter(Boolean).join(', ')}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold">{rupees(b.totals?.total)}</p>
                        <PaymentBadge b={b} />
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={b.status} short />
                        {b.agent?.name ? <p className="mt-1 text-xs text-ink-500">{b.agent.name}</p> : null}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex justify-end">{b.status === 'cancelled' ? <span className="text-xs text-ink-400">—</span> : <BookingActions booking={b} onChange={replace} layout="compact" />}</div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
          {res.meta.pages > 1 ? (
            <div className="mt-4 flex items-center justify-between text-sm text-ink-600">
              <span>
                Page {res.meta.page} of {res.meta.pages} · {res.meta.total} bookings
              </span>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" icon={ChevronLeft} disabled={page <= 1} onClick={() => update({ page: String(page - 1) })}>
                  Previous
                </Button>
                <Button size="sm" variant="outline" disabled={page >= res.meta.pages} onClick={() => update({ page: String(page + 1) })}>
                  Next <ChevronRight className="size-4" />
                </Button>
              </div>
            </div>
          ) : null}
        </>
      )}
    </>
  )
}
