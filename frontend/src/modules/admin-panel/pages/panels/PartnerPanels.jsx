import { useCallback, useEffect, useRef, useState } from 'react'
import { useAdminAuth } from '../../context/AuthContext'
import { panelApi } from '../../services/adminApi'
import { useList } from '../../hooks/useList'
import { DataTable, SearchBox } from '../../components/common/DataTable'
import { Alert, Badge, Btn, Card, Field, Modal, PageHeader, Spinner, formatDateTime } from '../../components/common/ui'
import CatalogTabsPage from '../catalog/CatalogTabsPage'
import { PartnersPage } from '../partners/PartnerPages'

const GROUPS = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-']
const BLOOD = { pending: ['Waiting for you', 'amber'], accepted: ['Reserved', 'blue'], declined: ['Declined', 'gray'], collected: ['Collected', 'green'], cancelled: ['Cancelled', 'gray'] }
const LAB = { agent_assigned: ['Collecting', 'gray'], sample_collected: ['Sample received', 'amber'], processing: ['Processing', 'blue'], report_ready: ['Report sent', 'green'] }

/** /admin/blood-banks — the bank's own panel for bank staff; the list of banks for Lifeline staff. */
export function BloodBanksPage() {
  const { admin } = useAdminAuth()
  const [view, setView] = useState('listings')
  if (admin?.scope?.kind === 'blood_bank') return <BloodBankPanel />
  return (
    <>
      <div className="mb-4 inline-flex rounded-lg bg-ink-100 p-1" role="tablist" aria-label="Blood bank views">
        {[
          ['listings', 'Listings & stock'],
          ['registrations', 'Registrations'],
        ].map(([key, label]) => (
          <button key={key} type="button" role="tab" aria-selected={view === key} onClick={() => setView(key)} className={`h-8 rounded-md px-3 text-sm font-semibold ${view === key ? 'bg-white text-ink-900 shadow-sm' : 'text-ink-500'}`}>
            {label}
          </button>
        ))}
      </div>
      {view === 'registrations' ? (
        <PartnersPage
          role="blood_bank"
          title="Blood bank registrations"
          description="Blood banks that signed up on the Blood Bank panel (/blood-bank). Approve them from the KYC queue — approval publishes the bank to customers and it then manages its own stock and requests."
        />
      ) : (
        <CatalogTabsPage
          title="Blood banks"
          description="Every blood bank customers can request from. Self-registered banks appear here once approved and keep their own stock up to date; others are managed by your team (Bookings → Blood)."
          tabs={[{ key: 'blood-banks', label: 'Blood banks' }]}
        />
      )}
    </>
  )
}

/** /admin/labs — the lab's own panel for lab staff; the list of labs for Lifeline staff. */
export function LabsPage() {
  const { admin } = useAdminAuth()
  const [view, setView] = useState('registrations')
  if (admin?.scope?.kind === 'lab') return <LabPanel />
  return (
    <>
      <div className="mb-4 inline-flex rounded-lg bg-ink-100 p-1" role="tablist" aria-label="Laboratory views">
        {[
          ['registrations', 'Registered labs'],
          ['processing', 'Sample-processing labs'],
        ].map(([key, label]) => (
          <button key={key} type="button" role="tab" aria-selected={view === key} onClick={() => setView(key)} className={`h-8 rounded-md px-3 text-sm font-semibold ${view === key ? 'bg-white text-ink-900 shadow-sm' : 'text-ink-500'}`}>
            {label}
          </button>
        ))}
      </div>
      {view === 'registrations' ? (
        <PartnersPage
          role="lab"
          title="Registered laboratories"
          description="Labs that signed up on the Laboratory panel (/lab). Approve them from the KYC queue — they then list their own tests and packages, run home collection and upload reports. Suspending a lab hides its tests from customers."
        />
      ) : (
        <CatalogTabsPage
          title="Sample-processing labs"
          description="Partner labs that process samples Lifeline 360 collects for its own catalogue tests. Send a sample to a lab from Bookings → Lab. To give one a login, add a staff member with the “Laboratory staff” role and choose the lab."
          tabs={[{ key: 'labs', label: 'Laboratories' }]}
        />
      )}
    </>
  )
}

/* -------------------------------------------------------------- blood bank */

function BloodBankPanel() {
  const { admin } = useAdminAuth()
  const [status, setStatus] = useState('active')
  const fetcher = useCallback((q) => panelApi.bloodRequests({ ...q, ...(status ? { status } : {}) }), [status])
  const list = useList(fetcher)
  const [openId, setOpenId] = useState(null)
  // New requests arrive without a refresh.
  useEffect(() => {
    const t = setInterval(list.reload, 20000)
    return () => clearInterval(t)
  }, [list.reload])
  return (
    <>
      <PageHeader title={admin.scope.name} description="Blood requests sent to your bank through Lifeline 360, and your stock as patients see it in the app." />
      <StockEditor />
      <div className="mt-8 mb-4 flex flex-wrap items-center gap-2">
        <h2 className="mr-auto font-semibold text-ink-900">Requests {list.meta?.pending ? <Badge tone="amber">{list.meta.pending} waiting</Badge> : null}</h2>
        <SearchBox value={list.search} onChange={list.setSearch} placeholder="Search code or patient" />
        <select aria-label="Status" className="h-9 rounded-lg border border-ink-200 bg-white px-2 text-sm" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="active">Open</option>
          {Object.entries(BLOOD).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}
          <option value="">All</option>
        </select>
      </div>
      <DataTable
        rows={list.rows}
        loading={list.loading}
        error={list.error}
        meta={list.meta}
        page={list.page}
        onPage={list.setPage}
        empty="No requests right now."
        columns={[
          { key: 'code', header: 'Request', render: (r) => (<div><p className="font-medium text-ink-900">{r.code}</p><p className="text-xs text-ink-500">{formatDateTime(r.createdAt)}</p></div>) },
          { key: 'need', header: 'Needed', render: (r) => (<div><p className="font-semibold">{r.units} × {r.group}</p><p className="text-xs text-ink-500">{r.component}</p></div>) },
          { key: 'urgency', header: 'Urgency', render: (r) => <span className={r.urgency === 'Critical' ? 'font-semibold text-danger' : ''}>{r.urgency}</span> },
          { key: 'patient', header: 'Patient · hospital', render: (r) => `${r.patient} · ${r.hospital}` },
          { key: 'status', header: 'Status', render: (r) => <Badge tone={BLOOD[r.status]?.[1]}>{BLOOD[r.status]?.[0]}</Badge> },
          { key: 'open', header: <span className="sr-only">Open</span>, className: 'text-right', render: (r) => <Btn variant={r.status === 'pending' ? 'primary' : 'secondary'} onClick={() => setOpenId(r.id)}>{r.status === 'pending' ? 'Answer' : 'Open'}</Btn> },
        ]}
      />
      {openId ? <BloodAnswer id={openId} onClose={() => setOpenId(null)} onChanged={list.reload} /> : null}
    </>
  )
}

function StockEditor() {
  const [data, setData] = useState(null)
  const [draft, setDraft] = useState({})
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [error, setError] = useState('')
  const load = () => panelApi.stock().then((r) => { setData(r.data); setDraft(r.data.stock) })
  useEffect(() => {
    load()
  }, [])
  const save = async () => {
    setBusy(true)
    setError('')
    setMsg('')
    try {
      const r = await panelApi.updateStock({ stock: Object.fromEntries(GROUPS.map((g) => [g, Number(draft[g]) || 0])) })
      setData(r.data)
      setDraft(r.data.stock)
      setMsg('Stock saved — patients see it now.')
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }
  if (!data) return <Spinner />
  const changed = GROUPS.some((g) => Number(draft[g]) !== data.stock[g])
  return (
    <Card className="p-5">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-semibold text-ink-900">Units in stock</h2>
        <p className="text-xs text-ink-500">Last updated {formatDateTime(data.updatedAt)} · reserved units are taken off automatically</p>
      </div>
      <Alert>{error}</Alert>
      {msg ? <Alert tone="success">{msg}</Alert> : null}
      <div className="grid grid-cols-4 gap-3 sm:grid-cols-8">
        {GROUPS.map((g) => (
          <Field key={g} label={g} type="number" min={0} inputMode="numeric" value={draft[g] ?? 0} onChange={(e) => setDraft({ ...draft, [g]: e.target.value })} className={Number(draft[g]) === 0 ? '[&_input]:text-danger' : ''} />
        ))}
      </div>
      <Btn className="mt-4" loading={busy} disabled={!changed} onClick={save}>Save stock</Btn>
    </Card>
  )
}

function BloodAnswer({ id, onClose, onChanged }) {
  const [r, setR] = useState(null)
  const [note, setNote] = useState('')
  const [hours, setHours] = useState(6)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    panelApi.bloodRequest(id).then((x) => setR(x.data)).catch((e) => setError(e.message))
  }, [id])
  const run = async (fn) => {
    setBusy(true)
    setError('')
    try {
      setR((await fn()).data)
      onChanged?.()
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal open onClose={onClose} title={r ? `${r.code} · ${r.units} × ${r.group}` : 'Request'}>
      {!r ? (
        error ? <Alert>{error}</Alert> : <Spinner />
      ) : (
        <div className="space-y-4 text-sm">
          <Alert>{error}</Alert>
          <div className="flex flex-wrap gap-2"><Badge tone={BLOOD[r.status]?.[1]}>{BLOOD[r.status]?.[0]}</Badge><Badge tone={r.urgency === 'Critical' ? 'red' : 'amber'}>{r.urgency}</Badge></div>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
            <dt className="text-ink-500">Component</dt><dd>{r.component}</dd>
            <dt className="text-ink-500">Patient</dt><dd>{r.patient}</dd>
            <dt className="text-ink-500">Hospital</dt><dd>{r.hospital}</dd>
            <dt className="text-ink-500">Doctor’s requisition</dt><dd>{r.hasPrescription ? 'Yes — check it at the counter' : 'Not yet'}</dd>
            <dt className="text-ink-500">Contact</dt><dd><a className="text-brand-600" href={`tel:${r.contactPhone}`}>{r.contactPhone}</a></dd>
            {r.reservedUntil ? (<><dt className="text-ink-500">Held until</dt><dd>{formatDateTime(r.reservedUntil)}</dd></>) : null}
          </dl>
          {r.status === 'pending' ? (
            <div className="space-y-3 rounded-lg bg-brand-50 p-3">
              <Field label="Note for the patient (optional)" value={note} onChange={(e) => setNote(e.target.value)} hint="e.g. Collect from counter 2 with the requisition" />
              <Field label="Hold for (hours)" type="number" min={1} max={72} value={hours} onChange={(e) => setHours(e.target.value)} />
              <div className="flex gap-2">
                <Btn loading={busy} onClick={() => run(() => panelApi.bloodRespond(id, { decision: 'accept', note, reserveHours: Number(hours) || 6 }))}>Reserve units</Btn>
                <Btn variant="secondary" loading={busy} onClick={() => run(() => panelApi.bloodRespond(id, { decision: 'decline', note }))}>Can’t help</Btn>
              </div>
            </div>
          ) : null}
          {r.status === 'accepted' ? <Btn variant="secondary" loading={busy} onClick={() => run(() => panelApi.bloodCollected(id))}>Mark collected</Btn> : null}
        </div>
      )}
    </Modal>
  )
}

/* -------------------------------------------------------------- laboratory */

function LabPanel() {
  const { admin } = useAdminAuth()
  const [status, setStatus] = useState('active')
  const fetcher = useCallback((q) => panelApi.labBookings({ ...q, ...(status ? { status } : {}) }), [status])
  const list = useList(fetcher)
  const [openId, setOpenId] = useState(null)
  return (
    <>
      <PageHeader title={admin.scope.name} description="Samples Lifeline 360 has sent to your lab. Mark them processing, then upload the report — the patient gets it in the app straight away." />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {list.meta?.waiting ? <Badge tone="amber">{list.meta.waiting} to process</Badge> : null}
        <div className="ml-auto flex gap-2">
          <SearchBox value={list.search} onChange={list.setSearch} placeholder="Search code or patient" />
          <select aria-label="Status" className="h-9 rounded-lg border border-ink-200 bg-white px-2 text-sm" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="active">To do</option>
            <option value="report_ready">Reports sent</option>
            <option value="">All</option>
          </select>
        </div>
      </div>
      <DataTable
        rows={list.rows}
        loading={list.loading}
        error={list.error}
        meta={list.meta}
        page={list.page}
        onPage={list.setPage}
        empty="No samples waiting."
        columns={[
          { key: 'code', header: 'Booking', render: (b) => (<div><p className="font-medium text-ink-900">{b.code}</p><p className="text-xs text-ink-500">{b.sentAt ? `Sent ${formatDateTime(b.sentAt)}` : ''}</p></div>) },
          { key: 'patient', header: 'Patient', render: (b) => [b.patient?.name, b.patient?.age != null && `${b.patient.age} yrs`, b.patient?.gender].filter(Boolean).join(', ') },
          { key: 'tests', header: 'Tests', render: (b) => <span className="line-clamp-2 max-w-xs">{b.items.map((i) => i.name).join(', ')}</span> },
          { key: 'status', header: 'Status', render: (b) => <Badge tone={LAB[b.status]?.[1]}>{LAB[b.status]?.[0] ?? b.status}</Badge> },
          { key: 'open', header: <span className="sr-only">Open</span>, className: 'text-right', render: (b) => <Btn variant="secondary" onClick={() => setOpenId(b.id)}>Open</Btn> },
        ]}
      />
      {openId ? <LabSample id={openId} onClose={() => setOpenId(null)} onChanged={list.reload} /> : null}
    </>
  )
}

function LabSample({ id, onClose, onChanged }) {
  const [b, setB] = useState(null)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const file = useRef(null)
  useEffect(() => {
    panelApi.labBooking(id).then((x) => setB(x.data)).catch((e) => setError(e.message))
  }, [id])
  const run = async (fn) => {
    setBusy(true)
    setError('')
    try {
      setB((await fn()).data)
      onChanged?.()
    } catch (e) {
      setError(Object.values(e.fieldErrors || {})[0] || e.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal open onClose={onClose} title={b ? `${b.code} · ${b.patient?.name}` : 'Sample'}>
      {!b ? (
        error ? <Alert>{error}</Alert> : <Spinner />
      ) : (
        <div className="space-y-4 text-sm">
          <Alert>{error}</Alert>
          <Badge tone={LAB[b.status]?.[1]}>{LAB[b.status]?.[0] ?? b.status}</Badge>
          <ul className="divide-y divide-ink-100 rounded-lg border border-ink-200">
            {b.items.map((i) => <li key={i.test} className="flex justify-between px-3 py-2"><span>{i.name}</span><span className="text-ink-500">{i.sample}</span></li>)}
          </ul>
          {b.status === 'sample_collected' ? <Btn variant="secondary" loading={busy} onClick={() => run(() => panelApi.labProcessing(id))}>Mark processing</Btn> : null}
          {['sample_collected', 'processing', 'report_ready'].includes(b.status) ? (
            <div className="space-y-3 rounded-lg bg-brand-50 p-3">
              <Field label="Note for the patient (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
              <input ref={file} type="file" accept="application/pdf,image/png,image/jpeg,image/webp" aria-label="Report file (PDF or image)" className="block text-sm" />
              <Btn loading={busy} onClick={() => file.current?.files?.[0] && run(() => panelApi.labReport(id, file.current.files[0], note))}>{b.report ? 'Replace report' : 'Upload report'}</Btn>
            </div>
          ) : null}
          {b.report ? <p><a className="text-brand-600" target="_blank" rel="noopener noreferrer" href={panelApi.labReportUrl(id)}>Open uploaded report</a> · {formatDateTime(b.report.uploadedAt)}</p> : null}
        </div>
      )}
    </Modal>
  )
}
