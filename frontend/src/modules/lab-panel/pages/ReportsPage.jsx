import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { FileCheck2, FileText, Search } from 'lucide-react'
import { labApi } from '../api'
import { usePanel } from '../context/PanelContext'
import { BASE } from '../layout/PanelLayout'
import { BookingActions, testsLabel } from '../components/BookingParts'
import { Card, EmptyState, PageTitle, Segmented, Spinner, StatusBadge, formatDateTime, formatDay } from '../components/ui'

/** Digital report desk: samples waiting for a report, and reports already delivered. */
export default function ReportsPage() {
  const { tick, toast } = usePanel()
  const [params, setParams] = useSearchParams()
  const status = params.get('status') === 'ready' ? 'ready' : 'pending'
  const [search, setSearch] = useState('')
  const [res, setRes] = useState(null)
  useEffect(() => {
    const t = setTimeout(() => {
      labApi
        .reports({ status, search, limit: 50 })
        .then(setRes)
        .catch((e) => toast({ title: 'Couldn’t load reports', text: e.message, tone: 'danger' }))
    }, 200)
    return () => clearTimeout(t)
  }, [status, search, tick, toast])
  const replace = (next) => setRes((r) => ({ ...r, data: r.data.map((b) => (b.id === next.id ? { ...b, ...next } : b)) }))

  return (
    <>
      <PageTitle title="Reports" description="Upload signed reports — patients get them in the Lifeline 360 app straight away." />
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center">
        <Segmented
          value={status}
          onChange={(k) => setParams(k === 'ready' ? { status: 'ready' } : {}, { replace: true })}
          options={[
            { key: 'pending', label: 'Awaiting report', count: res?.meta?.pending },
            { key: 'ready', label: 'Delivered', count: 0 },
          ]}
        />
        <label className="flex h-11 flex-1 items-center gap-2 rounded-xl border border-ink-200 bg-white px-3 focus-within:border-aqua-500">
          <Search className="size-4 text-ink-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search booking code or patient" className="h-full flex-1 bg-transparent text-sm outline-none" aria-label="Search reports" />
        </label>
      </div>
      {!res ? (
        <Spinner />
      ) : !res.data.length ? (
        <Card>
          <EmptyState icon={status === 'ready' ? FileCheck2 : FileText} title={status === 'ready' ? 'No reports delivered yet' : 'No samples waiting'} text={status === 'ready' ? 'Delivered reports are listed here.' : 'Collected samples waiting for a report show up here.'} />
        </Card>
      ) : (
        <Card className="divide-y divide-ink-100">
          {res.data.map((b) => (
            <div key={b.id} className="flex flex-col gap-3 px-4 py-4 sm:px-5 md:flex-row md:items-center">
              <Link to={`${BASE}/bookings/${b.id}`} className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold text-ink-900">{b.patient?.name}</p>
                  <StatusBadge status={b.status} short />
                </div>
                <p className="truncate text-sm text-ink-600">
                  {b.code} · {testsLabel(b.items)}
                </p>
                <p className="text-xs text-ink-500">{b.status === 'report_ready' ? `Delivered ${formatDateTime(b.reportAt)}${b.reportNote ? ` · “${b.reportNote}”` : ''}` : `Collected ${b.collectedAt ? formatDateTime(b.collectedAt) : formatDay(b.slotDate)}`}</p>
              </Link>
              <BookingActions booking={b} onChange={replace} />
            </div>
          ))}
        </Card>
      )}
    </>
  )
}
