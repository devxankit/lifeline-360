import { useCallback, useState } from 'react'
import { useAdminAuth } from '../../context/AuthContext'
import { membershipsApi } from '../../services/adminApi'
import { useList } from '../../hooks/useList'
import { DataTable, SearchBox } from '../../components/common/DataTable'
import { Alert, Badge, Btn, Field, Modal, formatDateTime } from '../../components/common/ui'

const TONE = { active: 'green', expired: 'gray', cancelled: 'red' }
const daysLeft = (d) => Math.ceil((new Date(d).getTime() - Date.now()) / 86400000)

/** Members: who has a membership, when it ends, renewals due; staff can cancel one. */
export default function MembersList() {
  const { can } = useAdminAuth()
  const [view, setView] = useState('active')
  const fetcher = useCallback((q) => membershipsApi.list({ ...q, ...(view === 'due' ? { expiring: 30 } : view ? { status: view } : {}) }), [view])
  const list = useList(fetcher)
  const [cancelling, setCancelling] = useState(null)
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const cancel = async () => {
    setBusy(true)
    setError('')
    try {
      await membershipsApi.cancel(cancelling._id, reason.trim())
      setCancelling(null)
      setReason('')
      list.reload()
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <SearchBox value={list.search} onChange={list.setSearch} placeholder="Search member ID, name or phone" />
        <select aria-label="Show" className="h-9 rounded-lg border border-ink-200 bg-white px-2 text-sm" value={view} onChange={(e) => setView(e.target.value)}>
          <option value="active">Active</option>
          <option value="due">Renewal due (30 days)</option>
          <option value="expired">Expired</option>
          <option value="cancelled">Cancelled</option>
          <option value="">All</option>
        </select>
        {list.meta?.active != null ? <span className="text-sm text-ink-500">{list.meta.active} active members</span> : null}
      </div>
      <DataTable
        rows={list.rows}
        loading={list.loading}
        error={list.error}
        meta={list.meta}
        page={list.page}
        onPage={list.setPage}
        empty="No members here yet."
        columns={[
          { key: 'id', header: 'Member', render: (m) => (<div><p className="font-medium text-ink-900">{m.customer?.name || '—'}</p><p className="text-xs text-ink-500 tabular-nums">{m.memberId} · {m.customer?.phone}</p></div>) },
          { key: 'plan', header: 'Plan', render: (m) => `${m.plan?.name} · ₹${m.plan?.price ?? '—'}` },
          { key: 'family', header: 'Family', render: (m) => (m.members?.length ? m.members.map((x) => x.name).join(', ') : '—') },
          { key: 'valid', header: 'Valid till', render: (m) => (<div><p>{formatDateTime(m.validTill)}</p>{m.status === 'active' ? <p className={`text-xs ${daysLeft(m.validTill) <= 7 ? 'text-warning' : 'text-ink-500'}`}>{daysLeft(m.validTill)} days left{m.autoRenew ? ' · auto-renew on' : ''}</p> : null}</div>) },
          { key: 'status', header: 'Status', render: (m) => <Badge tone={TONE[m.status]}>{m.status}</Badge> },
          { key: 'act', header: <span className="sr-only">Actions</span>, className: 'text-right', render: (m) => (can('users.write') && m.status === 'active' ? <Btn variant="secondary" onClick={() => setCancelling(m)}>Cancel</Btn> : null) },
        ]}
      />
      <Modal
        open={Boolean(cancelling)}
        onClose={() => setCancelling(null)}
        title={`Cancel ${cancelling?.memberId}?`}
        footer={<><Btn variant="ghost" onClick={() => setCancelling(null)}>Keep</Btn><Btn variant="danger" loading={busy} disabled={reason.trim().length < 3} onClick={cancel}>Cancel membership</Btn></>}
      >
        <Alert>{error}</Alert>
        <p className="mb-3 text-sm text-ink-600">Benefits stop straight away. Refund any unused amount from Payments if needed.</p>
        <Field label="Reason (kept in the audit log)" value={reason} onChange={(e) => setReason(e.target.value)} autoFocus />
      </Modal>
    </>
  )
}
