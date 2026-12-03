import { useEffect, useMemo, useState } from 'react'
import { Minus, Plus, RotateCcw, Save } from 'lucide-react'
import { cn } from '@/lib/cn'
import { bankApi } from '../api'
import { usePanel } from '../context/PanelContext'
import { Alert, Badge, Button, Card, CardHeader, GROUPS, PageTitle, Spinner, Toggle, groupLabel, timeAgo } from '../components/ui'

const level = (n) => (n === 0 ? { label: 'Out of stock', tone: 'red' } : n <= 3 ? { label: 'Low', tone: 'amber' } : { label: 'Available', tone: 'green' })

/** Blood group management: units available per group, plus the "taking requests" switch. */
export default function InventoryPage() {
  const { tick, toast, bump } = usePanel()
  const [bank, setBank] = useState(null)
  // Only the groups being edited; everything else follows the live stock.
  const [edits, setEdits] = useState({})
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [switching, setSwitching] = useState(false)

  useEffect(() => {
    bankApi
      .stock()
      .then(setBank)
      .catch((e) => setError(e.message))
  }, [tick])

  const draft = useMemo(() => ({ ...bank?.stock, ...edits }), [bank, edits])
  const changed = useMemo(() => (bank ? GROUPS.filter((g) => Number(draft[g]) !== bank.stock[g]) : []), [bank, draft])
  const total = GROUPS.reduce((a, g) => a + (Number(draft[g]) || 0), 0)

  const setUnits = (g, v) => setEdits((d) => ({ ...d, [g]: Math.max(0, Math.min(100000, Number.isFinite(v) ? Math.round(v) : 0)) }))
  const save = async () => {
    setSaving(true)
    setError('')
    try {
      const next = await bankApi.saveStock(Object.fromEntries(changed.map((g) => [g, Number(draft[g]) || 0])))
      setBank(next)
      setEdits({})
      toast({ tone: 'success', title: 'Stock updated', text: 'Patients now see your new availability.' })
      bump()
    } catch (e) {
      setError(e.message)
    } finally {
      setSaving(false)
    }
  }
  const setAccepting = async (v) => {
    setSwitching(true)
    try {
      setBank(await bankApi.setAccepting(v))
      bump()
    } catch (e) {
      setError(e.message)
    } finally {
      setSwitching(false)
    }
  }

  if (!bank) return error ? <Alert>{error}</Alert> : <Spinner />
  return (
    <div className={cn(changed.length ? 'pb-24' : '')}>
      <PageTitle title="Blood stock" description={`What patients see when they check availability · last updated ${timeAgo(bank.stockUpdatedAt)}`} />

      <Card className={cn('mb-5 flex flex-wrap items-center gap-4 p-4 sm:p-5', bank.accepting ? 'border-success/30' : 'border-ink-200')}>
        <div className="min-w-0 flex-1">
          <p className="font-display font-bold text-ink-900">Availability status</p>
          <p className="text-sm text-ink-500">{bank.accepting ? 'Open — patients can send you blood requests.' : 'Paused — you’re listed, but new requests are blocked.'}</p>
        </div>
        <div className="flex items-center gap-3">
          <Badge tone={bank.accepting ? 'green' : 'gray'}>{bank.accepting ? 'Taking requests' : 'Paused'}</Badge>
          <Toggle size="lg" checked={bank.accepting} onChange={setAccepting} disabled={switching} label="Taking new blood requests" />
        </div>
      </Card>

      {error ? <Alert className="mb-4">{error}</Alert> : null}

      <Card>
        <CardHeader title="Units by blood group" description={`${total} units in total · reserved units are already taken off`} />
        <div className="grid grid-cols-2 gap-2.5 p-3 sm:gap-3 sm:p-5 xl:grid-cols-4">
          {GROUPS.map((g) => {
            const n = Number(draft[g]) || 0
            const l = level(n)
            const dirty = n !== bank.stock[g]
            return (
              <div key={g} className={cn('rounded-2xl border p-3 transition sm:p-4', dirty ? 'border-brand-300 bg-brand-50/40 ring-2 ring-brand-100' : 'border-ink-100')}>
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <span className="font-display text-xl font-extrabold text-emergency-700 sm:text-2xl">{groupLabel(g)}</span>
                  <Badge tone={l.tone}>{l.label}</Badge>
                </div>
                <div className="mt-3 flex items-center gap-1.5 sm:mt-4 sm:gap-2">
                  <button type="button" aria-label={`One fewer ${g} unit`} onClick={() => setUnits(g, n - 1)} disabled={n === 0} className="grid size-9 shrink-0 place-items-center rounded-xl border border-ink-200 text-ink-700 hover:bg-ink-50 disabled:opacity-40 sm:size-11">
                    <Minus className="size-4" />
                  </button>
                  <input
                    aria-label={`${g} units`}
                    inputMode="numeric"
                    value={draft[g] ?? 0}
                    onChange={(e) => setUnits(g, Number(e.target.value.replace(/\D/g, '')))}
                    onFocus={(e) => e.target.select()}
                    className="h-9 w-full min-w-0 rounded-xl border border-ink-200 text-center font-display text-lg sm:h-11 sm:text-xl font-extrabold tabular-nums focus:border-brand-500 focus:ring-3 focus:ring-brand-100 focus:outline-none"
                  />
                  <button type="button" aria-label={`One more ${g} unit`} onClick={() => setUnits(g, n + 1)} className="grid size-9 shrink-0 place-items-center rounded-xl border border-ink-200 text-ink-700 hover:bg-ink-50 sm:size-11">
                    <Plus className="size-4" />
                  </button>
                </div>
                <p className="mt-2 h-4 text-xs text-ink-500">{dirty ? `was ${bank.stock[g]}` : 'units'}</p>
              </div>
            )
          })}
        </div>
      </Card>

      {bank.components?.length ? (
        <p className="mt-4 text-sm text-ink-500">
          Components you supply: <span className="font-medium text-ink-700">{bank.components.join(', ')}</span>. Change these in your bank profile.
        </p>
      ) : null}

      {changed.length ? (
        <div className="fixed inset-x-0 bottom-16 z-20 border-t border-ink-100 bg-white/95 px-4 py-3 backdrop-blur lg:bottom-0 lg:left-64">
          <div className="mx-auto flex max-w-6xl items-center gap-3">
            <p className="flex-1 text-sm font-medium text-ink-700">
              {changed.length} group{changed.length > 1 ? 's' : ''} changed: {changed.map(groupLabel).join(', ')}
            </p>
            <Button variant="ghost" icon={RotateCcw} onClick={() => setEdits({})}>
              <span className="hidden sm:inline">Discard</span>
            </Button>
            <Button icon={Save} loading={saving} onClick={save}>
              Save stock
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
