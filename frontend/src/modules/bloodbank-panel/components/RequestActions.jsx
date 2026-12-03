import { useState } from 'react'
import { Check, PackageCheck, X } from 'lucide-react'
import { cn } from '@/lib/cn'
import { bankApi } from '../api'
import { usePanel } from '../context/PanelContext'
import { Alert, Button, Field, GroupChip, Sheet, groupLabel } from './ui'

const HOLDS = [2, 4, 6, 12, 24]
const DECLINE_REASONS = ['Not enough units of this group', 'Component not available', 'Requisition form needed', 'Outside our service area', 'Bank closed at this time']

/** Accept (reserve units for N hours) or decline (with a reason the requester sees). */
export function RespondSheet({ request: r, decision, stock, onClose, onDone }) {
  const { toast, bump } = usePanel()
  const [hours, setHours] = useState(6)
  const [note, setNote] = useState('')
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const accept = decision === 'accept'
  const available = stock?.[r.group]
  const short = accept && available != null && available < r.units

  const send = async () => {
    setBusy(true)
    setError('')
    const fullNote = accept ? note.trim() : [reason, note.trim()].filter(Boolean).join(' — ')
    try {
      const next = await bankApi.respond(r.id, { decision, note: fullNote || undefined, reserveHours: accept ? hours : undefined })
      toast({ tone: accept ? 'success' : 'info', title: accept ? `${r.units} × ${groupLabel(r.group)} reserved` : 'Request declined', text: accept ? `Held for ${hours} hours. The requester has been notified.` : 'The requester has been told to try another bank.' })
      bump()
      onDone?.(next)
      onClose()
    } catch (e) {
      setError(e.fieldErrors?.note || e.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title={accept ? 'Accept & reserve units' : 'Decline request'}
      footer={
        <>
          <Button variant="outline" className="flex-1" onClick={onClose}>
            Back
          </Button>
          <Button variant={accept ? 'success' : 'primary'} className="flex-1" loading={busy} icon={accept ? Check : X} onClick={send} disabled={short || (!accept && !reason && !note.trim())}>
            {accept ? 'Accept & reserve' : 'Decline'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex items-center gap-3 rounded-2xl bg-ink-50 p-3">
          <GroupChip group={r.group} />
          <div className="min-w-0">
            <p className="font-semibold text-ink-900">
              {r.units} × {r.component}
            </p>
            <p className="truncate text-xs text-ink-500">
              {r.code} · {r.patient}
            </p>
          </div>
        </div>
        {accept ? (
          <>
            {available != null ? (
              short ? (
                <Alert>
                  You have only {available} unit{available === 1 ? '' : 's'} of {groupLabel(r.group)}. Update your stock first, or decline.
                </Alert>
              ) : (
                <p className="text-sm text-ink-600">
                  {r.units} of your {available} {groupLabel(r.group)} units will be taken off your available stock and held for this patient.
                </p>
              )
            ) : null}
            <div>
              <span className="mb-1.5 block text-sm font-semibold text-ink-800">Hold the units for</span>
              <div className="flex flex-wrap gap-2">
                {HOLDS.map((h) => (
                  <button key={h} type="button" onClick={() => setHours(h)} aria-pressed={hours === h} className={cn('h-10 rounded-xl border px-4 text-sm font-semibold', hours === h ? 'border-success bg-success-soft text-success' : 'border-ink-200 text-ink-700')}>
                    {h} hours
                  </button>
                ))}
              </div>
              <p className="mt-1.5 text-xs text-ink-500">If not collected by then, release them by cancelling from the request.</p>
            </div>
            <Field as="textarea" rows={2} label="Note for the requester (optional)" name="note" placeholder="e.g. Bring the signed requisition form and patient sample to counter 2" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} />
          </>
        ) : (
          <>
            <div>
              <span className="mb-1.5 block text-sm font-semibold text-ink-800">Reason</span>
              <div className="flex flex-wrap gap-2">
                {DECLINE_REASONS.map((x) => (
                  <button key={x} type="button" onClick={() => setReason(reason === x ? '' : x)} aria-pressed={reason === x} className={cn('rounded-full border px-3 py-1.5 text-xs font-semibold', reason === x ? 'border-emergency-500 bg-emergency-50 text-emergency-800' : 'border-ink-200 text-ink-700')}>
                    {x}
                  </button>
                ))}
              </div>
            </div>
            <Field as="textarea" rows={2} label="Anything else? (shown to the requester)" name="note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={250} />
          </>
        )}
        {error ? <Alert>{error}</Alert> : null}
      </div>
    </Sheet>
  )
}

/** Hand-over at the counter: the requester shows the 4-digit code from their app. */
export function CollectSheet({ request: r, onClose, onDone }) {
  const { toast, bump } = usePanel()
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const send = async () => {
    setBusy(true)
    setError('')
    try {
      const next = await bankApi.collected(r.id, code)
      toast({ tone: 'success', title: 'Marked as collected', text: `${r.units} × ${groupLabel(r.group)} handed over for ${r.patient}.` })
      bump()
      onDone?.(next)
      onClose()
    } catch (e) {
      setError(e.fieldErrors?.code || e.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <Sheet
      open
      onClose={onClose}
      title="Hand over units"
      footer={
        <>
          <Button variant="outline" className="flex-1" onClick={onClose}>
            Back
          </Button>
          <Button variant="success" className="flex-1" icon={PackageCheck} loading={busy} disabled={code.length !== 4} onClick={send}>
            Confirm collection
          </Button>
        </>
      }
    >
      <p className="text-sm text-ink-600">Ask the person collecting for the 4-digit collection code shown in their Lifeline 360 app. Check the requisition form and ID as per your SOP.</p>
      <input
        aria-label="Collection code"
        inputMode="numeric"
        autoFocus
        className="mt-4 h-16 w-full rounded-2xl border border-ink-200 text-center font-display text-3xl font-extrabold tracking-[0.6em] focus:border-brand-500 focus:ring-3 focus:ring-brand-100 focus:outline-none"
        placeholder="••••"
        value={code}
        onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 4))}
      />
      {error ? <Alert className="mt-3">{error}</Alert> : null}
    </Sheet>
  )
}
