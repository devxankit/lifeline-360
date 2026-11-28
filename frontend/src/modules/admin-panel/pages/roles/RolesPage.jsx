import { useCallback, useEffect, useState } from 'react'
import { Lock, Pencil, Plus, Trash2 } from 'lucide-react'
import { useAdminAuth } from '../../context/AuthContext'
import { rolesApi } from '../../services/adminApi'
import { Alert, Badge, Btn, Card, Field, Modal, PageHeader, Spinner } from '../../components/common/ui'

const actionLabel = (permission) => {
  const action = permission.split('.').slice(1).join(' ')
  return action.charAt(0).toUpperCase() + action.slice(1)
}

function RoleForm({ open, editing, groups, onClose, onSaved }) {
  const [form, setForm] = useState({ name: '', description: '', permissions: [] })
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    setErrors({})
    setMessage('')
    setForm(editing ? { name: editing.name, description: editing.description, permissions: editing.permissions } : { name: '', description: '', permissions: [] })
  }, [open, editing])

  const toggle = (permission) =>
    setForm((f) => ({
      ...f,
      permissions: f.permissions.includes(permission) ? f.permissions.filter((p) => p !== permission) : [...f.permissions, permission],
    }))

  const toggleGroup = (group) => {
    const all = group.permissions.every((p) => form.permissions.includes(p))
    setForm((f) => ({
      ...f,
      permissions: all ? f.permissions.filter((p) => !group.permissions.includes(p)) : [...new Set([...f.permissions, ...group.permissions])],
    }))
  }

  const save = async (e) => {
    e.preventDefault()
    setBusy(true)
    setErrors({})
    setMessage('')
    try {
      if (editing) await rolesApi.update(editing.id, form)
      else await rolesApi.create(form)
      onSaved()
    } catch (err) {
      setErrors(err.fieldErrors || {})
      setMessage(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={editing ? `Edit role: ${editing.name}` : 'New role'}
      footer={
        <>
          <Btn variant="secondary" onClick={onClose}>Cancel</Btn>
          <Btn type="submit" form="role-form" loading={busy}>Save role</Btn>
        </>
      }
    >
      <form id="role-form" onSubmit={save} className="space-y-4" noValidate>
        <Alert>{message}</Alert>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Role name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} error={errors.name} />
          <Field label="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} error={errors.description} />
        </div>
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-ink-700">Permissions ({form.permissions.length})</legend>
          <div className="divide-y divide-ink-100 rounded-lg border border-ink-200">
            {groups.map((group) => {
              const all = group.permissions.every((p) => form.permissions.includes(p))
              return (
                <div key={group.key} className="flex flex-wrap items-center gap-x-5 gap-y-2 px-3 py-2.5">
                  <label className="flex w-48 items-center gap-2 text-sm font-semibold text-ink-900">
                    <input type="checkbox" checked={all} onChange={() => toggleGroup(group)} className="h-4 w-4 accent-brand-600" />
                    {group.label}
                  </label>
                  {group.permissions.map((p) => (
                    <label key={p} className="flex items-center gap-1.5 text-sm text-ink-600">
                      <input type="checkbox" checked={form.permissions.includes(p)} onChange={() => toggle(p)} className="h-4 w-4 accent-brand-600" />
                      {actionLabel(p)}
                    </label>
                  ))}
                </div>
              )
            })}
          </div>
        </fieldset>
      </form>
    </Modal>
  )
}

export default function RolesPage() {
  const { can } = useAdminAuth()
  const [roles, setRoles] = useState(null)
  const [groups, setGroups] = useState([])
  const [notice, setNotice] = useState({ tone: 'success', text: '' })
  const [modal, setModal] = useState({ open: false, editing: null })

  const load = useCallback(() => {
    Promise.all([rolesApi.list(), rolesApi.permissions()])
      .then(([r, p]) => {
        setRoles(r.data)
        setGroups(p.data)
      })
      .catch((err) => setNotice({ tone: 'danger', text: err.message }))
  }, [])

  useEffect(load, [load])

  const remove = async (role) => {
    if (!window.confirm(`Delete the role "${role.name}"?`)) return
    try {
      await rolesApi.remove(role.id)
      setNotice({ tone: 'success', text: 'Role deleted.' })
      load()
    } catch (err) {
      setNotice({ tone: 'danger', text: err.message })
    }
  }

  return (
    <>
      <PageHeader
        title="Roles & permissions"
        description="A role is a set of permissions. Give each staff member one role."
        actions={can('roles.write') ? <Btn icon={Plus} onClick={() => setModal({ open: true, editing: null })}>New role</Btn> : null}
      />
      <div className="mb-4"><Alert tone={notice.tone}>{notice.text}</Alert></div>
      {!roles ? (
        <Spinner />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {roles.map((role) => (
            <Card key={role.id} className="flex flex-col p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="flex items-center gap-1.5 font-semibold text-ink-900">
                    {role.isSystem ? <Lock size={14} className="text-ink-400" aria-label="System role" /> : null}
                    {role.name}
                  </h2>
                  <p className="mt-0.5 text-sm text-ink-500">{role.description || '—'}</p>
                </div>
                <Badge tone="gray">{role.staffCount} staff</Badge>
              </div>
              <p className="mt-3 flex-1 text-sm text-ink-600">
                {role.isSystem ? 'Every permission, always.' : `${role.permissions.length} permission${role.permissions.length === 1 ? '' : 's'}`}
              </p>
              {can('roles.write') && !role.isSystem ? (
                <div className="mt-3 flex gap-1 border-t border-ink-100 pt-3">
                  <Btn variant="ghost" icon={Pencil} onClick={() => setModal({ open: true, editing: role })}>Edit</Btn>
                  <Btn variant="ghost" icon={Trash2} onClick={() => remove(role)}>Delete</Btn>
                </div>
              ) : null}
            </Card>
          ))}
        </div>
      )}
      <RoleForm
        open={modal.open}
        editing={modal.editing}
        groups={groups}
        onClose={() => setModal({ open: false, editing: null })}
        onSaved={() => {
          setNotice({ tone: 'success', text: 'Role saved. Staff with this role get the change on their next request.' })
          setModal({ open: false, editing: null })
          load()
        }}
      />
    </>
  )
}
