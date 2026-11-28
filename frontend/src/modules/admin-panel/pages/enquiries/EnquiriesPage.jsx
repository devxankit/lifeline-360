import { useCallback, useEffect, useState } from 'react'
import { useAdminAuth } from '../../context/AuthContext'
import { enquiriesApi, staffApi } from '../../services/adminApi'
import { useList } from '../../hooks/useList'
import { DataTable, SearchBox } from '../../components/common/DataTable'
import { Alert, Badge, Btn, Field, Modal, PageHeader, Tabs, formatDateTime } from '../../components/common/ui'

const KINDS = { contact: 'Contact', partner: 'Partner', ambulance: 'Ambulance', blood: 'Blood' }
const STATUSES = { new: ['New', 'blue'], in_progress: ['In progress', 'amber'], resolved: ['Resolved', 'green'], spam: ['Spam', 'gray'] }
/** Website form option values → readable labels (see landing-page/schemas.js). */
const VALUE_LABELS = {
  topic: { general: 'General question', services: 'Services & bookings', membership: 'Membership', partners: 'Partnering with Lifeline 360', feedback: 'Feedback' },
}
const FIELD_LABELS = {
  name: 'Name', patientName: 'Patient', phone: 'Phone', email: 'Email', topic: 'Topic', message: 'Message', partnerType: 'Partner type',
  organisation: 'Organisation', city: 'City', pickup: 'Pickup address', note: 'Note', hospitalName: 'Hospital', bloodGroup: 'Blood group', units: 'Units',
}

function Detail({ enquiry, staff, onClose, onSaved, canWrite }) {
  const [status, setStatus] = useState(enquiry.status)
  const [assignedTo, setAssignedTo] = useState(enquiry.assignedTo?._id || '')
  const [note, setNote] = useState('')
  const [state, setState] = useState({ busy: false, error: '' })

  const save = async () => {
    setState({ busy: true, error: '' })
    try {
      const body = { status, assignedTo }
      if (note.trim()) body.note = note.trim()
      await enquiriesApi.update(enquiry.id, body)
      onSaved()
    } catch (err) {
      setState({ busy: false, error: err.message })
    }
  }

  const rows = Object.entries(enquiry.data).filter(([k, v]) => v && k !== 'hospitalId')
  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={`${KINDS[enquiry.kind]} enquiry · ${enquiry.name}`}
      footer={canWrite ? (<><Btn variant="secondary" onClick={onClose}>Close</Btn><Btn loading={state.busy} onClick={save}>Save</Btn></>) : null}
    >
      <div className="space-y-5">
        <Alert>{state.error}</Alert>
        <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
          {rows.map(([k, v]) => (
            <div key={k} className={k === 'message' || k === 'pickup' ? 'sm:col-span-2' : ''}>
              <dt className="text-xs font-semibold tracking-wide text-ink-500 uppercase">{FIELD_LABELS[k] || k}</dt>
              <dd className="mt-0.5 text-sm whitespace-pre-wrap text-ink-900">
                {k === 'phone' ? <a className="text-brand-600" href={`tel:${v}`}>{v}</a> : k === 'email' ? <a className="text-brand-600" href={`mailto:${v}`}>{v}</a> : VALUE_LABELS[k]?.[v] ?? String(v)}
              </dd>
            </div>
          ))}
          <div>
            <dt className="text-xs font-semibold tracking-wide text-ink-500 uppercase">Received</dt>
            <dd className="mt-0.5 text-sm text-ink-900">{formatDateTime(enquiry.createdAt)}</dd>
          </div>
        </dl>
        {canWrite ? (
          <div className="grid gap-4 border-t border-ink-100 pt-4 sm:grid-cols-2">
            <Field label="Status" as="select" value={status} onChange={(e) => setStatus(e.target.value)}>
              {Object.entries(STATUSES).map(([k, [label]]) => <option key={k} value={k}>{label}</option>)}
            </Field>
            <Field label="Assigned to" as="select" value={assignedTo} onChange={(e) => setAssignedTo(e.target.value)}>
              <option value="">Nobody</option>
              {staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </Field>
            <Field className="sm:col-span-2" label="Add a note" as="textarea" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Called back, booked for tomorrow." />
          </div>
        ) : null}
        {enquiry.notes?.length ? (
          <div>
            <p className="mb-2 text-sm font-semibold text-ink-900">Notes</p>
            <ul className="space-y-2">
              {[...enquiry.notes].reverse().map((n) => (
                <li key={n._id} className="rounded-lg bg-ink-50 px-3 py-2 text-sm">
                  <p className="text-ink-800">{n.text}</p>
                  <p className="mt-0.5 text-xs text-ink-500">{n.byName} · {formatDateTime(n.at)}</p>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </Modal>
  )
}

export default function EnquiriesPage() {
  const { can } = useAdminAuth()
  const [status, setStatus] = useState('new')
  const fetcher = useCallback((params) => enquiriesApi.list({ ...params, status: status === 'all' ? undefined : status }), [status])
  const list = useList(fetcher)
  const [open, setOpen] = useState(null)
  const [staff, setStaff] = useState([])

  useEffect(() => {
    if (can('staff.view')) staffApi.list({ limit: 100 }).then((r) => setStaff(r.data)).catch(() => {})
  }, [can])

  const byStatus = list.meta?.byStatus || {}
  const columns = [
    { key: 'createdAt', header: 'Received', className: 'whitespace-nowrap', render: (r) => formatDateTime(r.createdAt) },
    { key: 'kind', header: 'Type', render: (r) => <Badge tone={r.kind === 'ambulance' || r.kind === 'blood' ? 'red' : 'gray'}>{KINDS[r.kind]}</Badge> },
    { key: 'name', header: 'From', render: (r) => (<div><p className="font-medium text-ink-900">{r.name}</p><p className="text-xs text-ink-500 tabular-nums">{r.phone}</p></div>) },
    { key: 'summary', header: 'Details', render: (r) => <span className="line-clamp-1 max-w-sm text-ink-600">{r.data.message || r.data.pickup || (r.data.bloodGroup && `${r.data.units} × ${r.data.bloodGroup} · ${r.data.hospitalName}`) || r.data.organisation || '—'}</span> },
    { key: 'status', header: 'Status', render: (r) => <Badge tone={STATUSES[r.status][1]}>{STATUSES[r.status][0]}</Badge> },
    { key: 'assigned', header: 'Owner', render: (r) => r.assignedTo?.name || <span className="text-ink-400">—</span> },
    { key: 'open', header: <span className="sr-only">Open</span>, className: 'text-right', render: (r) => <Btn variant="secondary" onClick={() => setOpen(r)}>Open</Btn> },
  ]

  return (
    <>
      <PageHeader title="Enquiries & leads" description="Contact messages, partner sign-ups and ambulance / blood requests sent from the website." />
      <Tabs
        value={status}
        onChange={(s) => { setStatus(s); list.setPage(1) }}
        tabs={[
          { key: 'new', label: 'New', count: byStatus.new },
          { key: 'in_progress', label: 'In progress', count: byStatus.in_progress },
          { key: 'resolved', label: 'Resolved' },
          { key: 'spam', label: 'Spam' },
          { key: 'all', label: 'All' },
        ]}
      />
      <div className="mb-4 flex flex-wrap gap-2">
        <SearchBox value={list.search} onChange={list.setSearch} placeholder="Search name, phone, email" />
        <select aria-label="Filter by type" className="h-9 rounded-lg border border-ink-200 bg-white px-2 text-sm" value={list.filters.kind || ''} onChange={(e) => list.setFilter('kind', e.target.value)}>
          <option value="">All types</option>
          {Object.entries(KINDS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
        </select>
      </div>
      <DataTable columns={columns} rows={list.rows} loading={list.loading} error={list.error} meta={list.meta} page={list.page} onPage={list.setPage} empty="Nothing here." />
      {open ? (
        <Detail
          enquiry={open}
          staff={staff}
          canWrite={can('enquiries.write')}
          onClose={() => setOpen(null)}
          onSaved={() => { setOpen(null); list.reload() }}
        />
      ) : null}
    </>
  )
}
