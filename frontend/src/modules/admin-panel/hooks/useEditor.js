import { useState } from 'react'

/**
 * State for an add/edit dialog over a content resource.
 *   const ed = useEditor({ api: zonesApi, empty: EMPTY_ZONE, onSaved: list.reload })
 *   ed.openNew() / ed.openEdit(row) / ed.set('name')(event-or-value) / ed.save(toBody?)
 */
export function useEditor({ api, empty, onSaved }) {
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(empty)
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  const reset = (next, row) => {
    setForm(next)
    setEditing(row)
    setErrors({})
    setMessage('')
    setOpen(true)
  }

  return {
    open,
    editing,
    form,
    setForm,
    errors,
    message,
    busy,
    openNew: () => reset(empty, null),
    openEdit: (row, toForm = (r) => ({ ...empty, ...r })) => reset(toForm(row), row),
    close: () => setOpen(false),
    /** Field setter that accepts an input event or a raw value. */
    set: (key) => (eventOrValue) => {
      const value = eventOrValue?.target ? eventOrValue.target.value : eventOrValue
      setForm((f) => ({ ...f, [key]: value }))
    },
    async save(toBody = (f) => f) {
      setBusy(true)
      setErrors({})
      setMessage('')
      try {
        const body = toBody(form)
        if (editing) await api.update(editing.id, body)
        else await api.create(body)
        setOpen(false)
        onSaved?.(editing ? 'Changes saved.' : 'Added.')
      } catch (err) {
        setErrors(err.fieldErrors || {})
        setMessage(err.message)
      } finally {
        setBusy(false)
      }
    },
  }
}
