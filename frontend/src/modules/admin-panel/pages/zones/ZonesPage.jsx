import { useState } from 'react'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useAdminAuth } from '../../context/AuthContext'
import { zonesApi } from '../../services/adminApi'
import { useList } from '../../hooks/useList'
import { useEditor } from '../../hooks/useEditor'
import { DataTable, SearchBox } from '../../components/common/DataTable'
import { Alert, Badge, Btn, CheckboxGroup, Field, Modal, PageHeader, Switch } from '../../components/common/ui'
import { SERVICES, labelOf } from '../../constants'

const EMPTY = { name: '', city: '', state: '', pincodesText: '', services: SERVICES.map((s) => s.value), active: true, notes: '' }

export default function ZonesPage() {
  const { can } = useAdminAuth()
  const list = useList(zonesApi.list)
  const [notice, setNotice] = useState({ tone: 'success', text: '' })
  const ed = useEditor({
    api: zonesApi,
    empty: EMPTY,
    onSaved: (text) => {
      setNotice({ tone: 'success', text })
      list.reload()
    },
  })

  const remove = async (row) => {
    if (!window.confirm(`Delete the zone "${row.name}"? Its pincodes will show as not served.`)) return
    try {
      await zonesApi.remove(row.id)
      setNotice({ tone: 'success', text: 'Zone deleted.' })
      list.reload()
    } catch (err) {
      setNotice({ tone: 'danger', text: err.message })
    }
  }

  const pincodeError = Object.entries(ed.errors).find(([k]) => k.startsWith('pincodes'))?.[1]

  const columns = [
    { key: 'name', header: 'Zone', render: (r) => (<div><p className="font-medium text-ink-900">{r.name}</p><p className="text-xs text-ink-500">{[r.city, r.state].filter(Boolean).join(', ')}</p></div>) },
    { key: 'pincodes', header: 'Pincodes', render: (r) => <span className="tabular-nums">{r.pincodes.length}</span> },
    { key: 'services', header: 'Live services', render: (r) => (r.services.length === SERVICES.length ? 'All' : r.services.map((s) => labelOf(SERVICES, s)).join(', ') || '—') },
    { key: 'active', header: 'Status', render: (r) => <Badge tone={r.active ? 'green' : 'gray'}>{r.active ? 'Active' : 'Paused'}</Badge> },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      className: 'text-right',
      render: (r) =>
        can('settings.write') ? (
          <div className="flex justify-end gap-1">
            <Btn variant="ghost" icon={Pencil} aria-label={`Edit ${r.name}`} onClick={() => ed.openEdit(r, (z) => ({ ...EMPTY, ...z, pincodesText: z.pincodes.join(', ') }))} />
            <Btn variant="ghost" icon={Trash2} aria-label={`Delete ${r.name}`} onClick={() => remove(r)} />
          </div>
        ) : null,
    },
  ]

  return (
    <>
      <PageHeader
        title="Zones & service areas"
        description="Which pincodes Lifeline 360 serves, and which services are live in each. The apps check a pincode against these zones."
        actions={can('settings.write') ? <Btn icon={Plus} onClick={ed.openNew}>Add zone</Btn> : null}
      />
      <div className="mb-4 space-y-3">
        <Alert tone={notice.tone}>{notice.text}</Alert>
        <SearchBox value={list.search} onChange={list.setSearch} placeholder="Search zone, city or pincode" />
      </div>
      <DataTable columns={columns} rows={list.rows} loading={list.loading} error={list.error} meta={list.meta} page={list.page} onPage={list.setPage} empty="No zones yet." />

      <Modal
        open={ed.open}
        onClose={ed.close}
        size="lg"
        title={ed.editing ? `Edit ${ed.editing.name}` : 'Add zone'}
        footer={
          <>
            <Btn variant="secondary" onClick={ed.close}>Cancel</Btn>
            <Btn
              loading={ed.busy}
              onClick={() =>
                ed.save(({ pincodesText, ...f }) => ({ ...f, pincodes: pincodesText.split(/[\s,]+/).map((p) => p.trim()).filter(Boolean) }))
              }
            >
              Save zone
            </Btn>
          </>
        }
      >
        <div className="space-y-4">
          <Alert>{Object.keys(ed.errors).length ? '' : ed.message}</Alert>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Zone name" value={ed.form.name} onChange={ed.set('name')} error={ed.errors.name} />
            <Field label="City" value={ed.form.city} onChange={ed.set('city')} error={ed.errors.city} />
            <Field label="State" value={ed.form.state} onChange={ed.set('state')} error={ed.errors.state} />
          </div>
          <Field
            label="Pincodes"
            as="textarea"
            value={ed.form.pincodesText}
            onChange={ed.set('pincodesText')}
            error={pincodeError}
            hint="6-digit pincodes separated by commas, spaces or new lines. Duplicates are removed."
          />
          <CheckboxGroup label="Services live in this zone" options={SERVICES} value={ed.form.services} onChange={ed.set('services')} error={ed.errors.services} />
          <Switch label="Zone active" description="Paused zones show as not served." checked={ed.form.active} onChange={ed.set('active')} />
          <Field label="Internal notes" as="textarea" value={ed.form.notes} onChange={ed.set('notes')} error={ed.errors.notes} />
        </div>
      </Modal>
    </>
  )
}
