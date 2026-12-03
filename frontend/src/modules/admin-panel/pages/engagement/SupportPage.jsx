import { useCallback, useEffect, useRef, useState } from 'react'
import { useAdminAuth } from '../../context/AuthContext'
import { supportApi } from '../../services/adminApi'
import { useList } from '../../hooks/useList'
import { DataTable, SearchBox } from '../../components/common/DataTable'
import { Alert, Badge, Btn, Field, Modal, PageHeader, Spinner, formatDateTime } from '../../components/common/ui'

const STATUS = { open: ['Needs reply', 'amber'], waiting_customer: ['Waiting for customer', 'blue'], resolved: ['Resolved', 'green'], closed: ['Closed', 'gray'] }
const APP = { user: 'Customer', driver: 'Driver', partner: 'Partner', bloodbank: 'Blood bank', lab: 'Laboratory' }

/** Support desk: help requests from all three apps, as conversations. */
export default function SupportPage() {
  const [status, setStatus] = useState('active')
  const [app, setApp] = useState('')
  const fetcher = useCallback((q) => supportApi.list({ ...q, ...(status ? { status } : {}), ...(app ? { app } : {}) }), [status, app])
  const list = useList(fetcher)
  const [openId, setOpenId] = useState(null)
  const by = list.meta?.byStatus || {}
  return (
    <>
      <PageHeader title="Support" description="Help requests from customers, drivers and partners. Replies appear in their app straight away." />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <SearchBox value={list.search} onChange={list.setSearch} placeholder="Search ticket, subject or booking" />
        <select aria-label="Status" className="h-9 rounded-lg border border-ink-200 bg-white px-2 text-sm" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="active">Open ({(by.open || 0) + (by.waiting_customer || 0)})</option>
          <option value="open">Needs reply ({by.open || 0})</option>
          <option value="waiting_customer">Waiting for customer</option>
          <option value="resolved">Resolved</option>
          <option value="closed">Closed</option>
          <option value="">All</option>
        </select>
        <select aria-label="App" className="h-9 rounded-lg border border-ink-200 bg-white px-2 text-sm" value={app} onChange={(e) => setApp(e.target.value)}>
          <option value="">All apps</option>
          {Object.entries(APP).map(([k, l]) => <option key={k} value={k}>{l} app</option>)}
        </select>
      </div>
      <DataTable
        rows={list.rows}
        loading={list.loading}
        error={list.error}
        meta={list.meta}
        page={list.page}
        onPage={list.setPage}
        empty="No requests here. 🎉"
        columns={[
          { key: 'subject', header: 'Request', render: (t) => (<div className="max-w-md"><p className={`text-ink-900 ${t.unreadForStaff ? 'font-semibold' : 'font-medium'}`}>{t.unreadForStaff ? '● ' : ''}{t.subject}</p><p className="text-xs text-ink-500 line-clamp-1">{t.code} · {t.lastMessage}</p></div>) },
          { key: 'who', header: 'From', render: (t) => (<div><p>{t.user?.name || '—'}</p><p className="text-xs text-ink-500">{APP[t.app]} · {t.user?.phone}</p></div>) },
          { key: 'cat', header: 'Topic', render: (t) => (<span className="capitalize">{t.category}{t.priority === 'high' ? <Badge tone="red">Urgent</Badge> : null}</span>) },
          { key: 'last', header: 'Last message', render: (t) => formatDateTime(t.lastMessageAt) },
          { key: 'status', header: 'Status', render: (t) => <Badge tone={STATUS[t.status]?.[1]}>{STATUS[t.status]?.[0]}</Badge> },
          { key: 'open', header: <span className="sr-only">Open</span>, className: 'text-right', render: (t) => <Btn variant="secondary" onClick={() => setOpenId(t.id)}>Open</Btn> },
        ]}
      />
      {openId ? <Conversation id={openId} onClose={() => setOpenId(null)} onChanged={list.reload} /> : null}
    </>
  )
}

function Conversation({ id, onClose, onChanged }) {
  const { can } = useAdminAuth()
  const [t, setT] = useState(null)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const end = useRef(null)
  const load = () => supportApi.get(id).then((r) => { setT(r.data); onChanged?.() }).catch((e) => setError(e.message))
  useEffect(() => {
    load()
  }, [id]) // eslint-disable-line react-hooks/exhaustive-deps
  // Braces matter: newer browsers return a promise from scrollIntoView, and an effect must not return one.
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' })
  }, [t?.messages?.length])

  const run = async (fn) => {
    setBusy(true)
    setError('')
    try {
      const r = await fn()
      setT(r.data)
      setText('')
      onChanged?.()
    } catch (e) {
      setError(Object.values(e.fieldErrors || {})[0] || e.message)
    } finally {
      setBusy(false)
    }
  }
  const write = can('support.write') && t?.status !== 'closed'
  return (
    <Modal open onClose={onClose} size="lg" title={t ? `${t.code} · ${t.subject}` : 'Request'}>
      {!t ? (
        error ? <Alert>{error}</Alert> : <Spinner />
      ) : (
        <div className="space-y-4 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={STATUS[t.status]?.[1]}>{STATUS[t.status]?.[0]}</Badge>
            <span className="text-ink-500">{t.user?.name || 'Someone'} · <a className="text-brand-600" href={`tel:${t.user?.phone}`}>{t.user?.phone}</a> · {APP[t.app]} app · <span className="capitalize">{t.category}</span></span>
            {t.booking?.code ? <Badge tone="blue">{t.booking.service} {t.booking.code}</Badge> : null}
            {t.rating ? <Badge tone="green">Rated {t.rating}/5</Badge> : null}
          </div>
          <Alert>{error}</Alert>
          <div className="max-h-96 space-y-3 overflow-y-auto rounded-lg bg-ink-50 p-3">
            {t.messages.map((m, i) => (
              <div key={i} className={`flex ${m.from === 'staff' ? 'justify-end' : ''}`}>
                <div className={`max-w-[80%] rounded-xl px-3 py-2 ${m.from === 'staff' ? 'bg-brand-600 text-white' : 'border border-ink-200 bg-white text-ink-900'}`}>
                  <p className="whitespace-pre-wrap">{m.text}</p>
                  <p className={`mt-1 text-xs ${m.from === 'staff' ? 'text-white/75' : 'text-ink-400'}`}>{m.from === 'staff' ? m.staffName || 'Support' : 'Customer'} · {formatDateTime(m.at)}</p>
                </div>
              </div>
            ))}
            <div ref={end} />
          </div>
          {write ? (
            <div className="space-y-2">
              <Field label="Reply" as="textarea" rows={3} value={text} onChange={(e) => setText(e.target.value)} />
              <div className="flex flex-wrap gap-2">
                <Btn loading={busy} disabled={text.trim().length < 2} onClick={() => run(() => supportApi.reply(id, { message: text.trim() }))}>Send reply</Btn>
                <Btn variant="secondary" loading={busy} disabled={text.trim().length < 2} onClick={() => run(() => supportApi.reply(id, { message: text.trim(), status: 'resolved' }))}>Send & mark resolved</Btn>
                {t.status !== 'resolved' ? <Btn variant="ghost" loading={busy} onClick={() => run(() => supportApi.update(id, { status: 'resolved' }))}>Mark resolved</Btn> : null}
                <Btn variant="ghost" loading={busy} onClick={() => run(() => supportApi.update(id, { status: 'closed' }))}>Close</Btn>
                <Btn variant="ghost" loading={busy} onClick={() => run(() => supportApi.update(id, { priority: t.priority === 'high' ? 'normal' : 'high' }))}>{t.priority === 'high' ? 'Not urgent' : 'Mark urgent'}</Btn>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </Modal>
  )
}
