import { useCallback, useState } from 'react'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useAdminAuth } from '../../context/AuthContext'
import { bannersApi, mediaApi } from '../../services/adminApi'
import ImageInput from '../common/ImageInput'
import { useList } from '../../hooks/useList'
import { useEditor } from '../../hooks/useEditor'
import { DataTable } from '../common/DataTable'
import { Alert, Badge, Btn, CheckboxGroup, Field, Modal, Switch, formatDateTime } from '../common/ui'
import { CLIENT_APPS, SERVICES, labelOf } from '../../constants'

const toLocalInput = (d) => (d ? new Date(new Date(d).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '')

function liveState(b) {
  const now = Date.now()
  if (!b.active) return ['Off', 'gray']
  if (b.startsAt && new Date(b.startsAt) > now) return ['Scheduled', 'amber']
  if (b.endsAt && new Date(b.endsAt) <= now) return ['Ended', 'gray']
  return ['Live', 'green']
}

/** Banners for the given apps (the editor can still tick others). */
export default function BannerManager({ apps, defaultApps = apps }) {
  const { can } = useAdminAuth()
  const canWrite = can('content.write')
  const fetcher = useCallback(async (params) => {
    const res = await bannersApi.list({ ...params, limit: 100 })
    return { ...res, data: res.data.filter((b) => b.apps.some((a) => apps.includes(a))) }
  }, [apps])
  const list = useList(fetcher)
  const [notice, setNotice] = useState({ tone: 'success', text: '' })
  const empty = { title: '', subtitle: '', imageUrl: '', apps: defaultApps, placement: 'home', linkType: 'none', linkValue: '', sortOrder: 0, active: true, startsAt: '', endsAt: '' }
  const ed = useEditor({
    api: bannersApi,
    empty,
    onSaved: (text) => {
      setNotice({ tone: 'success', text })
      list.reload()
    },
  })

  const remove = async (row) => {
    if (!window.confirm(`Delete the banner "${row.title}"?`)) return
    try {
      await bannersApi.remove(row.id)
      list.reload()
    } catch (err) {
      setNotice({ tone: 'danger', text: err.message })
    }
  }

  const columns = [
    { key: 'image', header: '', render: (r) => (<div className="h-10 w-20 overflow-hidden rounded bg-ink-100">{r.imageUrl ? <img src={r.imageUrl} alt="" className="h-full w-full object-cover" /> : null}</div>) },
    { key: 'title', header: 'Banner', render: (r) => (<div><p className="font-medium text-ink-900">{r.title}</p><p className="text-xs text-ink-500">{r.subtitle}</p></div>) },
    { key: 'apps', header: 'Shown in', render: (r) => r.apps.map((a) => labelOf(CLIENT_APPS, a)).join(', ') },
    { key: 'when', header: 'Schedule', render: (r) => (r.startsAt || r.endsAt ? <span className="text-xs">{formatDateTime(r.startsAt)} → {formatDateTime(r.endsAt)}</span> : <span className="text-ink-400">Always</span>) },
    { key: 'state', header: 'Status', render: (r) => { const [label, tone] = liveState(r); return <Badge tone={tone}>{label}</Badge> } },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      className: 'text-right',
      render: (r) =>
        canWrite ? (
          <div className="flex justify-end gap-1">
            <Btn variant="ghost" icon={Pencil} aria-label={`Edit ${r.title}`} onClick={() => ed.openEdit(r, (b) => ({ ...empty, ...b, startsAt: toLocalInput(b.startsAt), endsAt: toLocalInput(b.endsAt) }))} />
            <Btn variant="ghost" icon={Trash2} aria-label={`Delete ${r.title}`} onClick={() => remove(r)} />
          </div>
        ) : null,
    },
  ]

  const toBody = (f) => ({
    ...f,
    startsAt: f.startsAt ? new Date(f.startsAt).toISOString() : '',
    endsAt: f.endsAt ? new Date(f.endsAt).toISOString() : '',
    linkValue: f.linkType === 'none' ? '' : f.linkValue,
  })

  return (
    <>
      <div className="mb-4 flex justify-end">{canWrite ? <Btn icon={Plus} onClick={ed.openNew}>Add banner</Btn> : null}</div>
      <div className="mb-3"><Alert tone={notice.tone}>{notice.text}</Alert></div>
      <DataTable columns={columns} rows={list.rows} loading={list.loading} error={list.error} meta={null} empty="No banners yet." />

      <Modal
        open={ed.open}
        onClose={ed.close}
        size="lg"
        title={ed.editing ? 'Edit banner' : 'Add banner'}
        footer={
          <>
            <Btn variant="secondary" onClick={ed.close}>Cancel</Btn>
            <Btn loading={ed.busy} onClick={() => ed.save(toBody)}>Save banner</Btn>
          </>
        }
      >
        <div className="space-y-4">
          <Alert>{Object.keys(ed.errors).length ? '' : ed.message}</Alert>
          <ImageInput value={ed.form.imageUrl} onChange={ed.set('imageUrl')} error={ed.errors.imageUrl} upload={mediaApi.upload} hint="PNG, JPG or WebP, up to 2 MB. Wide images (about 3:1) look best." />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Title" value={ed.form.title} onChange={ed.set('title')} error={ed.errors.title} />
            <Field label="Subtitle" value={ed.form.subtitle} onChange={ed.set('subtitle')} error={ed.errors.subtitle} />
          </div>
          <CheckboxGroup label="Show in" options={CLIENT_APPS} value={ed.form.apps} onChange={ed.set('apps')} error={ed.errors.apps} />
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="When tapped" as="select" value={ed.form.linkType} onChange={ed.set('linkType')}>
              <option value="none">Do nothing</option>
              <option value="service">Open a service</option>
              <option value="url">Open a link</option>
            </Field>
            {ed.form.linkType === 'service' ? (
              <Field label="Service" as="select" value={ed.form.linkValue} onChange={ed.set('linkValue')} error={ed.errors.linkValue}>
                <option value="">Choose…</option>
                {SERVICES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
              </Field>
            ) : ed.form.linkType === 'url' ? (
              <Field label="Link" type="url" placeholder="https://" value={ed.form.linkValue} onChange={ed.set('linkValue')} error={ed.errors.linkValue} />
            ) : <div />}
            <Field label="Display order" type="number" value={ed.form.sortOrder} onChange={ed.set('sortOrder')} error={ed.errors.sortOrder} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Show from (optional)" type="datetime-local" value={ed.form.startsAt} onChange={ed.set('startsAt')} error={ed.errors.startsAt} />
            <Field label="Show until (optional)" type="datetime-local" value={ed.form.endsAt} onChange={ed.set('endsAt')} error={ed.errors.endsAt} />
          </div>
          <Switch label="Banner on" checked={ed.form.active} onChange={ed.set('active')} />
        </div>
      </Modal>
    </>
  )
}
