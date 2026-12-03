import { useState } from 'react'
import { Landmark } from 'lucide-react'
import { partnerApi } from '../api'
import { Alert, Button, Field } from './ui'

/** Payout account. Only the last 4 digits are ever shown again. */
export default function BankForm({ bank, onSaved, compact = false }) {
  const [editing, setEditing] = useState(!bank?.last4)
  const [f, setF] = useState({ holder: bank?.holder || '', bankName: bank?.bankName || '', ifsc: bank?.ifsc || '', accountNumber: '' })
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }))

  if (!editing) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <span className="grid size-10 place-items-center rounded-xl bg-aqua-50 text-aqua-700">
          <Landmark className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-ink-900">
            {bank.bankName} ···· {bank.last4}
          </p>
          <p className="text-xs text-ink-500">
            {bank.holder} · {bank.ifsc}
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={() => setEditing(true)}>
          Change
        </Button>
      </div>
    )
  }

  const save = async () => {
    setBusy(true)
    setErrors({})
    try {
      const r = await partnerApi.saveBank(f)
      onSaved?.(r)
      setEditing(false)
    } catch (e) {
      setErrors({ ...e.fieldErrors, _form: Object.keys(e.fieldErrors || {}).length ? '' : e.message })
    } finally {
      setBusy(false)
    }
  }
  return (
    <div>
      <div className={compact ? 'grid gap-4' : 'grid gap-4 sm:grid-cols-2'}>
        <Field label="Account holder" required name="holder" value={f.holder} onChange={set('holder')} error={errors.holder} />
        <Field label="Bank name" required name="bankName" value={f.bankName} onChange={set('bankName')} error={errors.bankName} />
        <Field label="IFSC" required name="ifsc" value={f.ifsc} onChange={(e) => setF((x) => ({ ...x, ifsc: e.target.value.toUpperCase().slice(0, 11) }))} error={errors.ifsc} />
        <Field label="Account number" required name="accountNumber" inputMode="numeric" value={f.accountNumber} onChange={(e) => setF((x) => ({ ...x, accountNumber: e.target.value.replace(/\D/g, '').slice(0, 18) }))} error={errors.accountNumber} />
      </div>
      {errors._form ? <Alert className="mt-3">{errors._form}</Alert> : null}
      <div className="mt-4 flex gap-2">
        <Button onClick={save} loading={busy}>
          Save bank account
        </Button>
        {bank?.last4 ? (
          <Button variant="ghost" onClick={() => setEditing(false)}>
            Cancel
          </Button>
        ) : null}
      </div>
    </div>
  )
}
