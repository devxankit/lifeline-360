import { useState } from 'react'
import { Alert, Btn, Field, formatDateTime } from '../common/ui'

/** Shared bits for the booking detail dialogs. */
export const Section = ({ title, children }) => (
  <section>
    <h3 className="mb-1 text-xs font-semibold tracking-wide text-ink-500 uppercase">{title}</h3>
    {children}
  </section>
)

export const Timeline = ({ items, labels }) => (
  <section>
    <h3 className="mb-2 font-semibold text-ink-900">Timeline</h3>
    <ol className="space-y-1">
      {items?.map((x, i) => (
        <li key={i} className="flex gap-3">
          <span className="w-40 shrink-0 text-ink-500">{formatDateTime(x.at)}</span>
          <span className="text-ink-900">{labels[x.status]?.[0] ?? x.status}{x.by ? ` · by ${x.by}` : ''}{x.note ? ` — ${x.note}` : ''}</span>
        </li>
      ))}
    </ol>
  </section>
)

/** "Cancel" button that opens a reason box. */
export function CancelBox({ busy, onCancel, label = 'Cancel booking', who = 'the customer' }) {
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState('')
  if (!open) return <Btn variant="secondary" onClick={() => setOpen(true)}>{label}</Btn>
  return (
    <div className="flex w-full items-end gap-2 rounded-lg bg-danger-soft p-3">
      <Field className="flex-1" label={`Why cancel? (shown to ${who})`} value={reason} onChange={(e) => setReason(e.target.value)} autoFocus />
      <Btn variant="ghost" className="h-10" onClick={() => setOpen(false)}>Keep</Btn>
      <Btn variant="danger" className="h-10" loading={busy} disabled={reason.trim().length < 3} onClick={() => onCancel(reason.trim())}>{label}</Btn>
    </div>
  )
}

/** Runs an admin action, reloads, reports errors. */
export function useAction(load, onChanged) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const run = async (fn) => {
    setBusy(true)
    setError('')
    try {
      await fn()
      await load()
      onChanged?.()
    } catch (e) {
      setError(Object.values(e.fieldErrors || {})[0] || e.message)
    } finally {
      setBusy(false)
    }
  }
  return { busy, error, run, ErrorBox: () => <Alert>{error}</Alert> }
}
