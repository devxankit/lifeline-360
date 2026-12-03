import { useCallback, useEffect, useState } from 'react'
import { Send } from 'lucide-react'
import { useAdminAuth } from '../../context/AuthContext'
import { notificationsApi } from '../../services/adminApi'
import { useList } from '../../hooks/useList'
import { DataTable } from '../../components/common/DataTable'
import { Alert, Badge, Btn, Card, Field, Modal, PageHeader, Switch, Tabs, formatDateTime } from '../../components/common/ui'

const AUDIENCES = [
  ['customers', 'All customers'],
  ['drivers', 'Ambulance drivers'],
  ['vendors', 'Pharmacies'],
  ['caretakers', 'Nurses & caretakers'],
  ['partners', 'All partners'],
  ['everyone', 'Everyone'],
]
const TO_LABEL = { customer: 'Customer', driver: 'Driver', vendor: 'Pharmacy', caretaker: 'Caretaker', partner: 'Partner', blood_bank: 'Blood bank', lab: 'Laboratory' }

/** Notifications: edit what each automatic message says, and send broadcasts. */
export default function NotificationsPage() {
  const [tab, setTab] = useState('templates')
  return (
    <>
      <PageHeader title="Notifications" description="Messages people get in their app inbox (and as push once Firebase is set up). Edit the automatic ones, or send a broadcast." />
      <Tabs value={tab} onChange={setTab} tabs={[{ key: 'templates', label: 'Automatic messages' }, { key: 'broadcast', label: 'Broadcasts' }]} />
      {tab === 'templates' ? <Templates /> : <Broadcasts />}
    </>
  )
}

function Templates() {
  const { can } = useAdminAuth()
  const [rows, setRows] = useState(null)
  const [meta, setMeta] = useState({})
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(null)
  const [busy, setBusy] = useState(false)
  const load = useCallback(() => notificationsApi.templates().then((r) => { setRows(r.data); setMeta(r.meta) }).catch((e) => setError(e.message)), [])
  useEffect(() => {
    load()
  }, [load])

  const save = async () => {
    setBusy(true)
    setError('')
    try {
      await notificationsApi.updateTemplate(editing.key, { title: editing.title, body: editing.body, active: editing.active, push: editing.push })
      setEditing(null)
      load()
    } catch (e) {
      setError(Object.values(e.fieldErrors || {})[0] || e.message)
    } finally {
      setBusy(false)
    }
  }
  const reset = async () => {
    setBusy(true)
    try {
      await notificationsApi.resetTemplate(editing.key)
      setEditing(null)
      load()
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      {meta.pushEnabled === false ? <Alert tone="info">Push to phones is off — messages go to the in-app inbox only. Add your Firebase keys (PUSH_PROVIDER=fcm) to turn push on.</Alert> : null}
      <Alert>{error}</Alert>
      <DataTable
        rowKey="key"
        rows={rows || []}
        loading={!rows}
        columns={[
          { key: 'title', header: 'Message', render: (t) => (<div className="max-w-md"><p className="font-medium text-ink-900">{t.title}</p><p className="text-xs text-ink-500 line-clamp-2">{t.body}</p></div>) },
          { key: 'to', header: 'Goes to', render: (t) => TO_LABEL[t.to] || t.to },
          { key: 'service', header: 'Service', render: (t) => <span className="capitalize">{t.service}</span> },
          { key: 'sent', header: 'Sent (30 days)', render: (t) => <span className="tabular-nums">{t.sent30d}</span> },
          { key: 'state', header: 'Status', render: (t) => (<div className="flex gap-1">{t.active ? <Badge tone="green">On</Badge> : <Badge tone="gray">Off</Badge>}{t.edited ? <Badge tone="blue">Edited</Badge> : null}</div>) },
          { key: 'edit', header: <span className="sr-only">Edit</span>, className: 'text-right', render: (t) => (can('notifications.send') ? <Btn variant="secondary" onClick={() => setEditing({ ...t })}>Edit</Btn> : null) },
        ]}
      />
      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title="Edit message"
        footer={
          <>
            {editing?.edited ? <Btn variant="ghost" loading={busy} onClick={reset}>Restore original</Btn> : null}
            <Btn variant="ghost" onClick={() => setEditing(null)}>Cancel</Btn>
            <Btn loading={busy} onClick={save}>Save</Btn>
          </>
        }
      >
        {editing ? (
          <div className="space-y-4 text-sm">
            <p className="text-ink-500">Placeholders in double braces are filled in automatically: {(editing.defaultBody.match(/\{\{\w+\}\}/g) || []).concat(editing.defaultTitle.match(/\{\{\w+\}\}/g) || []).filter((v, i, a) => a.indexOf(v) === i).join(', ') || 'none for this message'}.</p>
            <Field label="Title" value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} />
            <Field label="Text" as="textarea" rows={3} value={editing.body} onChange={(e) => setEditing({ ...editing, body: e.target.value })} />
            <Switch checked={editing.active} onChange={(v) => setEditing({ ...editing, active: v })} label="Send this message" description="Off = nobody receives it." />
            <Switch checked={editing.push} onChange={(v) => setEditing({ ...editing, push: v })} label="Also push to phones" description="Inbox only when off." />
          </div>
        ) : null}
      </Modal>
    </>
  )
}

function Broadcasts() {
  const { can } = useAdminAuth()
  const fetcher = useCallback((q) => notificationsApi.campaigns(q), [])
  const list = useList(fetcher)
  const [form, setForm] = useState({ audience: 'customers', city: '', title: '', body: '', push: true })
  const [count, setCount] = useState(null)
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState('')

  useEffect(() => {
    setCount(null)
    const t = setTimeout(() => notificationsApi.preview({ audience: form.audience, city: form.city }).then((r) => setCount(r.data.recipients)).catch(() => {}), 300)
    return () => clearTimeout(t)
  }, [form.audience, form.city])

  const send = async () => {
    setBusy(true)
    setError('')
    try {
      const r = await notificationsApi.send(form)
      setDone(`Sent to ${r.data.recipients} people.`)
      setForm({ ...form, title: '', body: '' })
      setConfirming(false)
      list.reload()
    } catch (e) {
      setError(Object.values(e.fieldErrors || {})[0] || e.message)
      setConfirming(false)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      {can('notifications.send') ? (
        <Card className="space-y-4 p-5 lg:col-span-2">
          <h2 className="font-semibold text-ink-900">New broadcast</h2>
          <Alert>{error}</Alert>
          {done ? <Alert tone="success">{done}</Alert> : null}
          <Field label="Send to" as="select" value={form.audience} onChange={(e) => setForm({ ...form, audience: e.target.value })}>
            {AUDIENCES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </Field>
          {!['customers', 'everyone'].includes(form.audience) ? <Field label="Only in city (optional)" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} hint="Exact city name, e.g. New Delhi" /> : null}
          <Field label="Title" value={form.title} maxLength={80} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <Field label="Message" as="textarea" rows={3} maxLength={300} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} hint={`${form.body.length}/300`} />
          <Switch checked={form.push} onChange={(v) => setForm({ ...form, push: v })} label="Also push to phones" />
          <Btn icon={Send} disabled={form.title.trim().length < 3 || form.body.trim().length < 3 || !count} onClick={() => setConfirming(true)}>
            {count == null ? 'Counting…' : `Send to ${count} ${count === 1 ? 'person' : 'people'}`}
          </Btn>
        </Card>
      ) : null}
      <div className="lg:col-span-3">
        <DataTable
          rows={list.rows}
          loading={list.loading}
          error={list.error}
          meta={list.meta}
          page={list.page}
          onPage={list.setPage}
          empty="No broadcasts yet."
          columns={[
            { key: 'msg', header: 'Broadcast', render: (c) => (<div className="max-w-sm"><p className="font-medium text-ink-900">{c.title}</p><p className="text-xs text-ink-500 line-clamp-2">{c.body}</p></div>) },
            { key: 'to', header: 'To', render: (c) => `${AUDIENCES.find(([k]) => k === c.audience)?.[1]}${c.city ? ` · ${c.city}` : ''}` },
            { key: 'n', header: 'Reached', render: (c) => <span className="tabular-nums">{c.recipients}{c.push ? ` · ${c.pushed} pushed` : ''}</span> },
            { key: 'when', header: 'Sent', render: (c) => (<div><p>{formatDateTime(c.createdAt)}</p><p className="text-xs text-ink-500">{c.sentBy?.name}</p></div>) },
          ]}
        />
      </div>
      <Modal open={confirming} onClose={() => setConfirming(false)} title="Send this broadcast?" footer={<><Btn variant="ghost" onClick={() => setConfirming(false)}>Cancel</Btn><Btn loading={busy} onClick={send}>Send now</Btn></>}>
        <p className="text-sm text-ink-700">“{form.title}” goes to <strong>{count}</strong> people straight away. It can’t be unsent.</p>
      </Modal>
    </div>
  )
}
