import { useEffect, useMemo, useState } from 'react'
import { Clock, Droplets, Eye, EyeOff, Home, Package, Pencil, Plus, Search, TestTube, Trash2, X } from 'lucide-react'
import { cn } from '@/lib/cn'
import { labApi } from '../api'
import { usePanel } from '../context/PanelContext'
import { Alert, Badge, Button, Card, EmptyState, Field, PageTitle, Segmented, Sheet, Spinner, Toggle, rupees } from '../components/ui'

const EMPTY = { name: '', kind: 'test', category: '', price: '', mrp: '', testsCount: 1, turnaround: 'Reports in 24 hours', sample: 'Blood', preparation: '', includes: [], homeCollection: true, active: true }

function TestSheet({ test, kind, categories, ownTests, onClose, onSaved }) {
  const [f, setF] = useState(() => (test ? { ...EMPTY, ...test } : { ...EMPTY, kind }))
  const [draft, setDraft] = useState('')
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e?.target ? e.target.value : e }))
  const pkg = f.kind === 'package'
  const add = (name) => {
    const v = name.trim()
    if (v && !f.includes.includes(v)) setF((x) => ({ ...x, includes: [...x.includes, v] }))
    setDraft('')
  }
  const off = f.mrp > 0 && f.price > 0 && Number(f.price) < Number(f.mrp) ? Math.round((1 - f.price / f.mrp) * 100) : 0
  const save = async () => {
    setBusy(true)
    setErrors({})
    const body = { name: f.name, kind: f.kind, category: f.category, price: Number(f.price) || 0, mrp: Number(f.mrp) || 0, testsCount: pkg ? Math.max(Number(f.testsCount) || 1, f.includes.length) : 1, turnaround: f.turnaround, sample: f.sample, preparation: f.preparation, includes: pkg ? f.includes : [], homeCollection: f.homeCollection, active: f.active }
    try {
      onSaved(test ? await labApi.updateTest(test.id, body) : await labApi.createTest(body), !test)
      onClose()
    } catch (e) {
      setErrors({ ...e.fieldErrors, _form: Object.keys(e.fieldErrors || {}).length ? '' : e.message })
    } finally {
      setBusy(false)
    }
  }
  return (
    <Sheet
      open
      onClose={onClose}
      title={test ? `Edit ${pkg ? 'package' : 'test'}` : pkg ? 'New package' : 'New test'}
      footer={
        <>
          <Button variant="outline" className="flex-1" onClick={onClose}>
            Cancel
          </Button>
          <Button className="flex-1" loading={busy} onClick={save}>
            {test ? 'Save changes' : pkg ? 'Add package' : 'Add test'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {!test ? (
          <Segmented
            value={f.kind}
            onChange={(k) => setF((x) => ({ ...x, kind: k }))}
            options={[
              { key: 'test', label: 'Single test' },
              { key: 'package', label: 'Package' },
            ]}
          />
        ) : null}
        <Field label={pkg ? 'Package name' : 'Test name'} required name="testName" value={f.name} onChange={set('name')} error={errors.name} placeholder={pkg ? 'e.g. Diabetes care package' : 'e.g. HbA1c (Glycated haemoglobin)'} />
        <Field as="select" label="Category" name="category" value={f.category} onChange={set('category')} error={errors.category}>
          <option value="">Uncategorised</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="MRP (₹)" required type="number" min={0} name="mrp" value={f.mrp} onChange={set('mrp')} error={errors.mrp} />
          <Field label="Your price (₹)" required type="number" min={0} name="price" value={f.price} onChange={set('price')} error={errors.price} hint={off ? `Patients see ${off}% off` : 'What the patient pays'} />
        </div>
        {pkg ? (
          <div>
            <p className="mb-1.5 text-sm font-semibold text-ink-800">
              Tests included <span className="text-emergency-600">*</span>
            </p>
            <div className="flex gap-2">
              <input list="own-tests" value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), add(draft))} placeholder="Type a test or pick one of yours" className="h-11 flex-1 rounded-xl border border-ink-200 px-3.5 text-sm focus:border-brand-500 focus:ring-3 focus:ring-brand-100 focus:outline-none" aria-label="Add a test to the package" />
              <datalist id="own-tests">
                {ownTests.map((t) => (
                  <option key={t.id} value={t.name} />
                ))}
              </datalist>
              <Button variant="outline" onClick={() => add(draft)}>
                Add
              </Button>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {f.includes.map((t) => (
                <span key={t} className="inline-flex items-center gap-1 rounded-full bg-aqua-50 py-1 pr-1.5 pl-2.5 text-xs font-semibold text-aqua-800">
                  {t}
                  <button type="button" onClick={() => setF((x) => ({ ...x, includes: x.includes.filter((i) => i !== t) }))} aria-label={`Remove ${t}`} className="grid size-4 place-items-center rounded-full hover:bg-aqua-100">
                    <X className="size-3" />
                  </button>
                </span>
              ))}
            </div>
            {errors.includes ? <p className="mt-1 text-xs font-medium text-emergency-700">{errors.includes}</p> : null}
            <Field className="mt-3" label="Total parameters" type="number" min={1} name="testsCount" value={f.testsCount} onChange={set('testsCount')} hint="e.g. a full body checkup may cover 70+ parameters" />
          </div>
        ) : null}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Sample" name="sample" value={f.sample} onChange={set('sample')} placeholder="Blood, urine…" />
          <Field label="Report time" name="turnaround" value={f.turnaround} onChange={set('turnaround')} placeholder="Reports in 24 hours" />
        </div>
        <Field label="Preparation" name="preparation" value={f.preparation} onChange={set('preparation')} placeholder="e.g. 10–12 hours fasting" />
        <div className="space-y-3 rounded-xl border border-ink-100 p-3">
          <div className="flex items-center justify-between gap-3">
            <span>
              <span className="block text-sm font-semibold">Home collection</span>
              <span className="block text-xs text-ink-500">Off = needs a visit to the lab (not bookable in the app yet)</span>
            </span>
            <Toggle checked={f.homeCollection} onChange={set('homeCollection')} label="Home collection" />
          </div>
          <div className="flex items-center justify-between gap-3">
            <span>
              <span className="block text-sm font-semibold">Visible to patients</span>
              <span className="block text-xs text-ink-500">Hide to stop new bookings without deleting it</span>
            </span>
            <Toggle checked={f.active} onChange={set('active')} label="Visible to patients" />
          </div>
        </div>
        {errors._form ? <Alert>{errors._form}</Alert> : null}
      </div>
    </Sheet>
  )
}

export default function TestsPage() {
  const { toast } = usePanel()
  const [kind, setKind] = useState('test')
  const [category, setCategory] = useState('')
  const [search, setSearch] = useState('')
  const [all, setAll] = useState(null)
  const [categories, setCategories] = useState([])
  const [editing, setEditing] = useState(undefined)

  const load = () =>
    labApi
      .tests()
      .then(setAll)
      .catch((e) => toast({ title: 'Couldn’t load your tests', text: e.message, tone: 'danger' }))
  useEffect(() => {
    load()
    labApi.categories().then(setCategories).catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const catName = useMemo(() => Object.fromEntries(categories.map((c) => [c.id, c.name])), [categories])
  const list = (all || []).filter((t) => t.kind === kind && (!category || t.category === category) && (!search || t.name.toLowerCase().includes(search.toLowerCase())))
  const count = (k) => (all || []).filter((t) => t.kind === k).length

  const toggle = async (t) => {
    try {
      const next = await labApi.setTestActive(t.id, !t.active)
      setAll((xs) => xs.map((x) => (x.id === t.id ? next : x)))
      toast({ title: next.active ? `${t.name} is live` : `${t.name} hidden from patients`, tone: 'success' })
    } catch (e) {
      toast({ title: 'Couldn’t update', text: e.message, tone: 'danger' })
    }
  }
  const remove = async (t) => {
    if (!window.confirm(`Delete “${t.name}”? Past bookings keep their copy.`)) return
    try {
      await labApi.deleteTest(t.id)
      setAll((xs) => xs.filter((x) => x.id !== t.id))
      toast({ title: 'Deleted', tone: 'success' })
    } catch (e) {
      toast({ title: 'Couldn’t delete', text: e.message, tone: 'danger' })
    }
  }

  return (
    <>
      <PageTitle
        title="Tests & packages"
        description="Your catalogue and prices. Live items appear in the Lifeline 360 app for home collection."
        actions={
          <Button icon={Plus} onClick={() => setEditing(null)}>
            {kind === 'package' ? 'New package' : 'New test'}
          </Button>
        }
      />
      <div className="mb-4 flex flex-col gap-2 lg:flex-row lg:items-center">
        <Segmented
          value={kind}
          onChange={setKind}
          options={[
            { key: 'test', label: 'Tests', count: count('test') },
            { key: 'package', label: 'Packages', count: count('package') },
          ]}
        />
        <div className="flex flex-1 gap-2">
          <label className="flex h-11 flex-1 items-center gap-2 rounded-xl border border-ink-200 bg-white px-3 focus-within:border-aqua-500">
            <Search className="size-4 text-ink-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search your catalogue" className="h-full flex-1 bg-transparent text-sm outline-none" aria-label="Search tests" />
          </label>
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="h-11 max-w-[45%] rounded-xl border border-ink-200 bg-white px-3 text-sm" aria-label="Category">
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {!all ? (
        <Spinner />
      ) : !list.length ? (
        <Card>
          <EmptyState
            icon={kind === 'package' ? Package : TestTube}
            title={search || category ? 'Nothing matches' : kind === 'package' ? 'No packages yet' : 'No tests yet'}
            text={search || category ? 'Try another search or category.' : kind === 'package' ? 'Bundle tests into health checkups at a combined price.' : 'Add the tests your lab offers with your price and MRP.'}
            action={!search && !category ? <Button icon={Plus} onClick={() => setEditing(null)}>{kind === 'package' ? 'Create a package' : 'Add a test'}</Button> : null}
          />
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((t) => (
            <Card key={t.id} className={cn('flex flex-col p-4', !t.active && 'opacity-70')}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-display font-bold text-ink-900">{t.name}</p>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {t.category ? <Badge tone="aqua">{catName[t.category] || t.category}</Badge> : null}
                    {t.active ? <Badge tone="green">Live</Badge> : <Badge>Hidden</Badge>}
                    {!t.homeCollection ? <Badge tone="amber">Lab visit</Badge> : null}
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-display text-lg font-extrabold">{rupees(t.price)}</p>
                  {t.mrp > t.price ? (
                    <p className="text-xs text-ink-400">
                      <span className="line-through">{rupees(t.mrp)}</span> <span className="font-semibold text-success">{Math.round((1 - t.price / t.mrp) * 100)}% off</span>
                    </p>
                  ) : null}
                </div>
              </div>
              {t.kind === 'package' ? (
                <p className="mt-2 line-clamp-2 text-xs text-ink-600">
                  <span className="font-semibold">{t.testsCount} parameters:</span> {t.includes.join(', ')}
                </p>
              ) : null}
              <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-ink-500">
                {t.sample ? (
                  <span className="flex items-center gap-1">
                    <Droplets className="size-3.5" /> {t.sample}
                  </span>
                ) : null}
                {t.turnaround ? (
                  <span className="flex items-center gap-1">
                    <Clock className="size-3.5" /> {t.turnaround}
                  </span>
                ) : null}
                {t.homeCollection ? (
                  <span className="flex items-center gap-1">
                    <Home className="size-3.5" /> Home collection
                  </span>
                ) : null}
              </div>
              {t.preparation ? <p className="mt-1 text-xs text-ink-500">Prep: {t.preparation}</p> : null}
              <div className="mt-auto flex gap-1 border-t border-ink-100 pt-3">
                <Button size="sm" variant="ghost" icon={Pencil} onClick={() => setEditing(t)}>
                  Edit
                </Button>
                <Button size="sm" variant="ghost" icon={t.active ? EyeOff : Eye} onClick={() => toggle(t)}>
                  {t.active ? 'Hide' : 'Show'}
                </Button>
                <Button size="sm" variant="ghost" className="ml-auto text-emergency-700" icon={Trash2} onClick={() => remove(t)} aria-label={`Delete ${t.name}`} />
              </div>
            </Card>
          ))}
        </div>
      )}
      {editing !== undefined ? (
        <TestSheet
          test={editing}
          kind={kind}
          categories={categories}
          ownTests={(all || []).filter((t) => t.kind === 'test')}
          onClose={() => setEditing(undefined)}
          onSaved={(t, created) => {
            setAll((xs) => (created ? [...xs, t] : xs.map((x) => (x.id === t.id ? t : x))))
            if (created && t.kind !== kind) setKind(t.kind)
            toast({ title: created ? `${t.name} added` : 'Saved', text: created && t.active ? 'Patients can book it now.' : undefined, tone: 'success' })
          }}
        />
      ) : null}
    </>
  )
}
