import { useState } from 'react'
import { auditApi } from '../../services/adminApi'
import { useList } from '../../hooks/useList'
import { DataTable, SearchBox } from '../../components/common/DataTable'
import { Btn, Modal, PageHeader, formatDateTime } from '../../components/common/ui'

export default function AuditLogPage() {
  const list = useList(auditApi.list)
  const [detail, setDetail] = useState(null)

  const columns = [
    { key: 'createdAt', header: 'When', className: 'whitespace-nowrap', render: (r) => formatDateTime(r.createdAt) },
    { key: 'actor', header: 'Who', render: (r) => (<div><p className="font-medium text-ink-900">{r.actorName || 'System'}</p><p className="text-xs text-ink-500">{r.actorEmail}</p></div>) },
    { key: 'action', header: 'Action', render: (r) => <code className="rounded bg-ink-100 px-1.5 py-0.5 text-xs">{r.action}</code> },
    { key: 'entity', header: 'Record', render: (r) => (r.entity ? `${r.entity} · ${r.entityId?.slice(-6)}` : '—') },
    { key: 'ip', header: 'IP', render: (r) => <span className="text-ink-500 tabular-nums">{r.ip}</span> },
    {
      key: 'view',
      header: <span className="sr-only">Details</span>,
      className: 'text-right',
      render: (r) => (r.before || r.after || r.meta ? <Btn variant="ghost" onClick={() => setDetail(r)}>Details</Btn> : null),
    },
  ]

  return (
    <>
      <PageHeader title="Audit log" description="Every change made in this panel, and every admin sign-in. Entries cannot be edited." />
      <div className="mb-4">
        <SearchBox value={list.search} onChange={list.setSearch} placeholder="Search person, action, record" />
      </div>
      <DataTable columns={columns} rows={list.rows} rowKey="_id" loading={list.loading} error={list.error} meta={list.meta} page={list.page} onPage={list.setPage} />
      <Modal open={Boolean(detail)} onClose={() => setDetail(null)} size="lg" title={detail?.action ?? ''}>
        {detail ? (
          <div className="grid gap-4 md:grid-cols-2">
            {['before', 'after'].map((key) => (
              <div key={key}>
                <p className="mb-1 text-xs font-semibold tracking-wide text-ink-500 uppercase">{key}</p>
                <pre className="max-h-96 overflow-auto rounded-lg bg-ink-50 p-3 text-xs text-ink-800">{detail[key] ? JSON.stringify(detail[key], null, 2) : '—'}</pre>
              </div>
            ))}
            {detail.meta ? (
              <div className="md:col-span-2">
                <p className="mb-1 text-xs font-semibold tracking-wide text-ink-500 uppercase">Details</p>
                <pre className="overflow-auto rounded-lg bg-ink-50 p-3 text-xs text-ink-800">{JSON.stringify(detail.meta, null, 2)}</pre>
              </div>
            ) : null}
          </div>
        ) : null}
      </Modal>
    </>
  )
}
