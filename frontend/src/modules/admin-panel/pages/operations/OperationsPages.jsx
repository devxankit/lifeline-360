import { useCallback, useEffect, useMemo, useState } from 'react'
import { io } from 'socket.io-client'
import { Radio, RefreshCw } from 'lucide-react'
import { operationsApi } from '../../services/adminApi'
import { useList } from '../../hooks/useList'
import { DataTable, SearchBox } from '../../components/common/DataTable'
import { Alert, Badge, Btn, Card, PageHeader, Tabs, formatDateTime } from '../../components/common/ui'
import AmbulanceBookingDetail, { AMB_STATUS, AmbStatus, rupees } from '../../components/bookings/AmbulanceBookingDetail'

const minutesSince = (d) => (d ? Math.max(0, Math.round((Date.now() - new Date(d).getTime()) / 60000)) : null)
const ago = (d) => {
  const m = minutesSince(d)
  return m == null ? '—' : m < 1 ? 'just now' : m < 60 ? `${m} min ago` : `${Math.floor(m / 60)} h ${m % 60} min ago`
}

/**
 * Live operations: every active ambulance trip and every online driver,
 * updated instantly over Socket.IO (and re-fetched every 30 s as a safety net).
 */
export function LiveOperationsPage() {
  const [data, setData] = useState({ bookings: [], drivers: [] })
  const [error, setError] = useState('')
  const [connected, setConnected] = useState(false)
  const [openId, setOpenId] = useState(null)
  const [, tick] = useState(0)

  const load = useCallback(() => operationsApi.live().then((r) => { setData(r.data); setError('') }).catch((e) => setError(e.message)), [])

  useEffect(() => {
    load()
    const refresh = setInterval(load, 30000)
    const clock = setInterval(() => tick((t) => t + 1), 15000) // keep "x min ago" fresh
    const socket = io({ path: '/api/socket.io', withCredentials: true, transports: ['websocket', 'polling'] })
    socket.on('connect', () => setConnected(true))
    socket.on('disconnect', () => setConnected(false))
    socket.on('ops:booking', (b) =>
      setData((d) => {
        const live = ['searching', 'accepted', 'arrived', 'on_board', 'reached', 'no_driver'].includes(b.status)
        const others = d.bookings.filter((x) => x.id !== b.id)
        // Socket payloads lack the populated customer; keep the one we already have.
        const prev = d.bookings.find((x) => x.id === b.id)
        return { ...d, bookings: live ? [...others, { ...b, customer: prev?.customer ?? b.customer }].sort((x, y) => new Date(x.createdAt) - new Date(y.createdAt)) : others }
      })
    )
    socket.on('ops:driver', (u) =>
      setData((d) => {
        const exists = d.drivers.find((x) => String(x.user) === u.user)
        if (!u.online) return { ...d, drivers: d.drivers.filter((x) => String(x.user) !== u.user) }
        if (!exists) {
          load() // a new driver came online — fetch their details
          return d
        }
        return { ...d, drivers: d.drivers.map((x) => (String(x.user) === u.user ? { ...x, location: u.location ?? x.location, locationAt: u.location ? new Date().toISOString() : x.locationAt, busyWith: u.busyWith ?? null } : x)) }
      })
    )
    return () => {
      clearInterval(refresh)
      clearInterval(clock)
      socket.close()
    }
  }, [load])

  const waiting = data.bookings.filter((b) => b.status === 'searching' || b.status === 'no_driver')
  const onTrip = data.bookings.filter((b) => !['searching', 'no_driver'].includes(b.status))
  const free = data.drivers.filter((d) => !d.busyWith)

  const tripColumns = [
    { key: 'code', header: 'Booking', render: (b) => (<div><p className="font-medium text-ink-900">{b.code}</p><p className="text-xs text-ink-500">{b.ambulanceTypeName}</p></div>) },
    { key: 'status', header: 'Status', render: (b) => <AmbStatus status={b.status} /> },
    { key: 'wait', header: 'Waiting', render: (b) => { const m = minutesSince(b.createdAt); return <span className={m >= 5 && b.status === 'searching' ? 'font-semibold text-danger' : ''}>{m} min</span> } },
    { key: 'pickup', header: 'Pickup → hospital', render: (b) => <span className="line-clamp-2 max-w-xs">{b.pickup?.address} → {b.hospital?.name || '—'}</span> },
    { key: 'patient', header: 'Patient', render: (b) => [b.patient?.name, b.patient?.condition].filter(Boolean).join(' · ') || '—' },
    { key: 'driver', header: 'Driver', render: (b) => (b.driverSnapshot?.name ? `${b.driverSnapshot.name} · ${b.driverSnapshot.plate}` : b.offer?.driver ? 'Offer sent…' : '—') },
    { key: 'open', header: <span className="sr-only">Open</span>, className: 'text-right', render: (b) => <Btn variant="secondary" onClick={() => setOpenId(b.id)}>{['searching', 'no_driver'].includes(b.status) ? 'Assign' : 'Open'}</Btn> },
  ]

  return (
    <>
      <PageHeader
        title="Live operations"
        description="Ambulance requests and drivers right now."
        actions={
          <div className="flex items-center gap-3">
            <span className={`flex items-center gap-1.5 text-sm ${connected ? 'text-success' : 'text-ink-400'}`}>
              <Radio size={15} /> {connected ? 'Live' : 'Reconnecting…'}
            </span>
            <Btn variant="secondary" icon={RefreshCw} onClick={load}>Refresh</Btn>
          </div>
        }
      />
      <Alert>{error}</Alert>
      <div className="mb-6 grid gap-4 sm:grid-cols-4">
        {[
          ['Waiting for a driver', waiting.length, waiting.some((b) => b.status === 'no_driver') ? 'text-danger' : ''],
          ['On a trip', onTrip.length, ''],
          ['Drivers online', data.drivers.length, ''],
          ['Free drivers', free.length, free.length === 0 && data.drivers.length ? 'text-warning' : ''],
        ].map(([label, value, tone]) => (
          <Card key={label} className="p-4">
            <p className="text-sm text-ink-500">{label}</p>
            <p className={`mt-1 font-display text-2xl font-bold tabular-nums ${tone || 'text-ink-900'}`}>{value}</p>
          </Card>
        ))}
      </div>

      <h2 className="mb-2 font-semibold text-ink-900">Needs a driver</h2>
      <DataTable columns={tripColumns} rows={waiting} empty="No one is waiting. 🚑" />
      <h2 className="mt-8 mb-2 font-semibold text-ink-900">Trips in progress</h2>
      <DataTable columns={tripColumns} rows={onTrip} empty="No trips in progress." />

      <h2 className="mt-8 mb-2 font-semibold text-ink-900">Drivers online</h2>
      <DataTable
        rowKey="user"
        rows={data.drivers}
        empty="No drivers online."
        columns={[
          { key: 'name', header: 'Driver', render: (d) => (<div><p className="font-medium text-ink-900">{d.name}</p><a className="text-xs text-brand-600 tabular-nums" href={`tel:${d.phone}`}>{d.phone}</a></div>) },
          { key: 'vehicle', header: 'Vehicle', render: (d) => `${String(d.ambulanceType || '').toUpperCase()} · ${d.plate || '—'}` },
          { key: 'state', header: 'Status', render: (d) => (d.busyWith ? <Badge tone="blue">Busy</Badge> : <Badge tone="green">Free</Badge>) },
          { key: 'gps', header: 'Last GPS', render: (d) => { const m = minutesSince(d.locationAt); return <span className={m == null || m > 3 ? 'text-warning' : ''}>{d.locationAt ? ago(d.locationAt) : 'No GPS yet'}</span> } },
          { key: 'pos', header: 'Position', render: (d) => (d.location?.lat != null ? <a className="text-brand-600" target="_blank" rel="noopener noreferrer" href={`https://www.google.com/maps?q=${d.location.lat},${d.location.lng}`}>Open map</a> : '—') },
          { key: 'since', header: 'Online since', render: (d) => formatDateTime(d.onlineSince) },
        ]}
      />
      {openId ? <AmbulanceBookingDetail id={openId} drivers={data.drivers} onClose={() => setOpenId(null)} onChanged={load} /> : null}
    </>
  )
}

const SERVICE_TABS = [
  { key: 'ambulance', label: 'Ambulance' },
  { key: 'medicine', label: 'Medicine', phase: 7 },
  { key: 'nursing', label: 'Nursing', phase: 8 },
  { key: 'lab', label: 'Lab', phase: 9 },
  { key: 'doctor', label: 'Doctor', phase: 9 },
  { key: 'blood', label: 'Blood', phase: 9 },
]

/** Bookings & orders — one tab per service; ambulance first (Phase 5). */
export function BookingsPage() {
  const [service, setService] = useState('ambulance')
  const [status, setStatus] = useState('')
  const fetcher = useCallback((q) => operationsApi.list({ ...q, ...(status ? { status } : {}) }), [status])
  const list = useList(fetcher)
  const [openId, setOpenId] = useState(null)
  const tab = SERVICE_TABS.find((t) => t.key === service)
  const columns = useMemo(
    () => [
      { key: 'code', header: 'Booking', render: (b) => (<div><p className="font-medium text-ink-900">{b.code}</p><p className="text-xs text-ink-500">{formatDateTime(b.createdAt)}</p></div>) },
      { key: 'customer', header: 'Customer', render: (b) => (<div><p>{b.customer?.name || '—'}</p><p className="text-xs text-ink-500 tabular-nums">{b.customer?.phone}</p></div>) },
      { key: 'type', header: 'Type', render: (b) => b.ambulanceTypeName },
      { key: 'route', header: 'Pickup → hospital', render: (b) => <span className="line-clamp-2 max-w-xs">{b.pickup?.address} → {b.hospital?.name || '—'}</span> },
      { key: 'driver', header: 'Driver', render: (b) => b.driverSnapshot?.name || '—' },
      { key: 'fare', header: 'Fare', render: (b) => rupees(b.fare?.final ?? b.fare?.estimate) },
      { key: 'status', header: 'Status', render: (b) => <AmbStatus status={b.status} /> },
      { key: 'open', header: <span className="sr-only">Open</span>, className: 'text-right', render: (b) => <Btn variant="secondary" onClick={() => setOpenId(b.id)}>Open</Btn> },
    ],
    []
  )
  return (
    <>
      <PageHeader title="Bookings & orders" description="Every booking across services. Ambulance is live; the others switch on in later phases." />
      <Tabs value={service} onChange={setService} tabs={SERVICE_TABS.map((t) => ({ key: t.key, label: t.label }))} />
      {tab.phase ? (
        <Card className="px-6 py-14 text-center text-sm text-ink-500">{tab.label} orders arrive in Phase {tab.phase}.</Card>
      ) : (
        <>
          <div className="mb-4 flex flex-wrap gap-2">
            <SearchBox value={list.search} onChange={list.setSearch} placeholder="Search code, patient, address, driver" />
            <select aria-label="Status" className="h-9 rounded-lg border border-ink-200 bg-white px-2 text-sm" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">All statuses</option>
              <option value="active">Active now</option>
              {Object.entries(AMB_STATUS).map(([k, [label]]) => <option key={k} value={k}>{label}</option>)}
            </select>
          </div>
          <DataTable columns={columns} rows={list.rows} loading={list.loading} error={list.error} meta={list.meta} page={list.page} onPage={list.setPage} empty="No bookings yet." />
        </>
      )}
      {openId ? <AmbulanceBookingDetail id={openId} onClose={() => setOpenId(null)} onChanged={list.reload} /> : null}
    </>
  )
}
