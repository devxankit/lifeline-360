import { useCallback, useEffect, useState } from 'react'
import { Download } from 'lucide-react'
import { useAdminAuth } from '../../context/AuthContext'
import { reportsApi } from '../../services/adminApi'
import { Alert, Card, Field, PageHeader, Spinner } from '../../components/common/ui'

const rupees = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`
const pad = (n) => String(n).padStart(2, '0')
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const SERVICE = { ambulance: 'Ambulance', medicine: 'Medicine', nursing: 'Nursing', lab: 'Lab tests', doctor: 'Doctor', blood: 'Blood', membership: 'Membership' }
const EXPORTS = [
  ['payments', 'Customer payments'],
  ['ledger', 'Partner ledger'],
  ['payouts', 'Partner payouts'],
  ['customers', 'New customers'],
  ['bookings-ambulance', 'Ambulance bookings'],
  ['bookings-medicine', 'Medicine orders'],
  ['bookings-nursing', 'Nursing bookings'],
  ['bookings-lab', 'Lab bookings'],
  ['bookings-doctor', 'Doctor appointments'],
  ['bookings-blood', 'Blood requests'],
]

/** Reports: money and bookings for a date range, and CSV downloads. */
export default function ReportsPage() {
  const { can } = useAdminAuth()
  const today = new Date()
  const [from, setFrom] = useState(ymd(new Date(today.getFullYear(), today.getMonth(), today.getDate() - 29)))
  const [to, setTo] = useState(ymd(today))
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const load = useCallback(() => {
    setError('')
    reportsApi.summary({ from, to }).then((r) => setData(r.data)).catch((e) => setError(Object.values(e.fieldErrors || {})[0] || e.message))
  }, [from, to])
  useEffect(() => {
    load()
  }, [load])

  const t = data?.totals
  const max = Math.max(1, ...(data?.daily || []).map((d) => d.amount))
  return (
    <>
      <PageHeader
        title="Reports"
        description="Money collected, commission earned and bookings, for any dates. Download any list as a spreadsheet."
        actions={
          <div className="flex items-end gap-2">
            <Field label="From" type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} />
            <Field label="To" type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} />
          </div>
        }
      />
      <Alert>{error}</Alert>
      {!data ? (
        error ? null : <Spinner />
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ['Collected from customers', rupees(t.collected), `${rupees(t.online)} online · ${rupees(t.cash)} cash`],
              ['Lifeline commission', rupees(t.commission), 'From completed jobs'],
              ['Paid out to partners', rupees(t.payouts), `Refunds ${rupees(t.refunds)}`],
              ['New customers', t.newCustomers, `${t.activeMembers} active members now`],
            ].map(([label, value, note]) => (
              <Card key={label} className="p-4">
                <p className="text-sm text-ink-500">{label}</p>
                <p className="mt-1 font-display text-2xl font-bold text-ink-900 tabular-nums">{value}</p>
                <p className="mt-1 text-xs text-ink-500">{note}</p>
              </Card>
            ))}
          </div>

          <Card className="p-5">
            <h2 className="mb-3 font-semibold text-ink-900">Collected per day</h2>
            {data.daily.length ? (
              <div className="flex h-40 items-end gap-1" role="img" aria-label="Amount collected per day">
                {data.daily.map((d) => (
                  <div key={d.date} className="group relative flex-1">
                    <div className="rounded-t bg-brand-500" style={{ height: `${Math.max(2, (d.amount / max) * 150)}px` }} />
                    <span className="pointer-events-none absolute -top-7 left-1/2 hidden -translate-x-1/2 rounded bg-ink-900 px-2 py-0.5 text-xs whitespace-nowrap text-white group-hover:block">{d.date}: {rupees(d.amount)}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-ink-500">No payments in these dates.</p>
            )}
          </Card>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="overflow-x-auto p-5">
              <h2 className="mb-3 font-semibold text-ink-900">Money by service</h2>
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-ink-500 uppercase"><tr><th className="py-1">Service</th><th className="text-right">Collected</th><th className="text-right">Commission</th><th className="text-right">Partners</th></tr></thead>
                <tbody className="divide-y divide-ink-100 tabular-nums">
                  {data.money.length ? data.money.map((m) => (
                    <tr key={m.service}><td className="py-1.5">{SERVICE[m.service] || m.service}</td><td className="text-right">{rupees(m.collected)}</td><td className="text-right">{rupees(m.commission)}</td><td className="text-right">{rupees(m.partnerShare)}</td></tr>
                  )) : <tr><td colSpan={4} className="py-3 text-ink-500">Nothing yet.</td></tr>}
                </tbody>
              </table>
            </Card>
            <Card className="overflow-x-auto p-5">
              <h2 className="mb-3 font-semibold text-ink-900">Bookings by service</h2>
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-ink-500 uppercase"><tr><th className="py-1">Service</th><th className="text-right">Booked</th><th className="text-right">Completed</th><th className="text-right">Cancelled</th></tr></thead>
                <tbody className="divide-y divide-ink-100 tabular-nums">
                  {data.bookings.map((b) => (
                    <tr key={b.service}><td className="py-1.5">{SERVICE[b.service]}</td><td className="text-right">{b.total}</td><td className="text-right">{b.completed}</td><td className="text-right">{b.cancelled}</td></tr>
                  ))}
                </tbody>
              </table>
            </Card>
          </div>

          {can('reports.export') ? (
            <Card className="p-5">
              <h2 className="mb-1 font-semibold text-ink-900">Download as spreadsheet (CSV)</h2>
              <p className="mb-3 text-sm text-ink-500">For {from} to {to}. Opens in Excel or Google Sheets. Downloads are recorded in the audit log.</p>
              <div className="flex flex-wrap gap-2">
                {EXPORTS.map(([key, label]) => (
                  <a key={key} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-ink-200 bg-white px-3 text-sm font-medium text-ink-800 hover:bg-ink-50" href={reportsApi.exportUrl(key, { from, to })} download>
                    <Download size={15} aria-hidden="true" /> {label}
                  </a>
                ))}
              </div>
            </Card>
          ) : null}
        </div>
      )}
    </>
  )
}
