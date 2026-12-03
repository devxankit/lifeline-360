import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { MapPin, Search, Users } from 'lucide-react'
import { labApi } from '../api'
import { usePanel } from '../context/PanelContext'
import { BASE } from '../layout/PanelLayout'
import { CallLink } from '../components/BookingParts'
import { Badge, Card, EmptyState, PageTitle, Spinner, formatDateTime, rupees } from '../components/ui'

/** Customers who booked this lab, with the family members tested and their history. */
export default function PatientsPage() {
  const { toast } = usePanel()
  const [search, setSearch] = useState('')
  const [list, setList] = useState(null)
  useEffect(() => {
    const t = setTimeout(() => {
      labApi
        .patients(search)
        .then(setList)
        .catch((e) => toast({ title: 'Couldn’t load patients', text: e.message, tone: 'danger' }))
    }, 250)
    return () => clearTimeout(t)
  }, [search, toast])

  return (
    <>
      <PageTitle title="Patients" description="Everyone who has booked your lab, and the family members you’ve tested." />
      <label className="mb-4 flex h-11 items-center gap-2 rounded-xl border border-ink-200 bg-white px-3 focus-within:border-aqua-500">
        <Search className="size-4 text-ink-400" />
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, phone or patient" className="h-full flex-1 bg-transparent text-sm outline-none" aria-label="Search patients" />
      </label>
      {!list ? (
        <Spinner />
      ) : !list.length ? (
        <Card>
          <EmptyState icon={Users} title={search ? 'No one matches' : 'No patients yet'} text="Customers appear here after their first booking with you." />
        </Card>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {list.map((c) => (
            <Card key={c.id} className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-display font-bold text-ink-900">{c.name}</p>
                  {c.area || c.city ? (
                    <p className="flex items-center gap-1 text-xs text-ink-500">
                      <MapPin className="size-3" /> {[c.area, c.city].filter(Boolean).join(', ')}
                    </p>
                  ) : null}
                </div>
                <CallLink phone={c.phone} />
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {c.patients
                  .filter((p) => p.name)
                  .map((p) => (
                    <Badge key={`${p.name}-${p.relation}`} tone="aqua">
                      {p.name}
                      {p.age ? `, ${p.age}` : ''}
                      {p.relation ? ` · ${p.relation}` : ''}
                    </Badge>
                  ))}
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-ink-50 p-3 text-center">
                <div>
                  <p className="font-display text-lg font-extrabold tabular-nums">{c.bookings}</p>
                  <p className="text-[11px] text-ink-500">Bookings</p>
                </div>
                <div>
                  <p className="font-display text-lg font-extrabold tabular-nums">{c.completed}</p>
                  <p className="text-[11px] text-ink-500">Reports</p>
                </div>
                <div>
                  <p className="font-display text-lg font-extrabold tabular-nums">{rupees(c.spent)}</p>
                  <p className="text-[11px] text-ink-500">Paid</p>
                </div>
              </div>
              <p className="mt-2 text-xs text-ink-500">
                Last booking{' '}
                <Link to={`${BASE}/bookings/${c.lastId}`} className="font-semibold text-aqua-700">
                  {c.lastCode}
                </Link>{' '}
                · {formatDateTime(c.lastAt)} ·{' '}
                <Link to={`${BASE}/bookings?status=all&search=${encodeURIComponent(c.phone)}`} className="font-semibold text-aqua-700">
                  All bookings
                </Link>
              </p>
            </Card>
          ))}
        </div>
      )}
    </>
  )
}
