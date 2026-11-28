import { useState } from 'react'
import { useAdminAuth } from '../../context/AuthContext'
import { authApi } from '../../services/adminApi'
import { Alert, Badge, Btn, Card, Field, PageHeader } from '../../components/common/ui'
import { PASSWORD_HINT } from '../../constants'

function useSubmit() {
  const [state, setState] = useState({ busy: false, ok: '', error: '', fieldErrors: {} })
  const run = async (fn, okText) => {
    setState({ busy: true, ok: '', error: '', fieldErrors: {} })
    try {
      const result = await fn()
      setState({ busy: false, ok: okText ?? result?.message ?? 'Saved.', error: '', fieldErrors: {} })
      return result
    } catch (err) {
      setState({ busy: false, ok: '', error: err.fieldErrors ? '' : err.message, fieldErrors: err.fieldErrors || {} })
      return null
    }
  }
  return [state, run]
}

function Details() {
  const { admin, setAdmin } = useAdminAuth()
  const [form, setForm] = useState({ name: admin.name, phone: admin.phone || '' })
  const [state, run] = useSubmit()
  const submit = async (e) => {
    e.preventDefault()
    const res = await run(() => authApi.updateMe(form), 'Profile saved.')
    if (res) setAdmin(res.data.admin)
  }
  return (
    <Card className="p-5">
      <h2 className="font-semibold text-ink-900">Your details</h2>
      <form onSubmit={submit} className="mt-4 space-y-4" noValidate>
        <Alert>{state.error}</Alert>
        <Alert tone="success">{state.ok}</Alert>
        <Field label="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} error={state.fieldErrors.name} />
        <Field label="Email" value={admin.email} disabled hint="Ask a Super Admin to change your email." />
        <Field label="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} error={state.fieldErrors.phone} />
        <Btn type="submit" loading={state.busy}>Save</Btn>
      </form>
    </Card>
  )
}

function Password() {
  const [form, setForm] = useState({ currentPassword: '', newPassword: '' })
  const [state, run] = useSubmit()
  const submit = async (e) => {
    e.preventDefault()
    const res = await run(() => authApi.changePassword(form))
    if (res) setForm({ currentPassword: '', newPassword: '' })
  }
  return (
    <Card className="p-5">
      <h2 className="font-semibold text-ink-900">Change password</h2>
      <form onSubmit={submit} className="mt-4 space-y-4" noValidate>
        <Alert>{state.error}</Alert>
        <Alert tone="success">{state.ok}</Alert>
        <Field label="Current password" type="password" autoComplete="current-password" value={form.currentPassword} onChange={(e) => setForm({ ...form, currentPassword: e.target.value })} error={state.fieldErrors.currentPassword} />
        <Field label="New password" type="password" autoComplete="new-password" value={form.newPassword} onChange={(e) => setForm({ ...form, newPassword: e.target.value })} error={state.fieldErrors.newPassword} hint={PASSWORD_HINT} />
        <Btn type="submit" loading={state.busy}>Change password</Btn>
      </form>
    </Card>
  )
}

function TwoFactor() {
  const { admin, reload } = useAdminAuth()
  const [setup, setSetup] = useState(null)
  const [code, setCode] = useState('')
  const [state, run] = useSubmit()

  const start = async () => {
    const res = await run(() => authApi.setupTwoFactor(), '')
    if (res) setSetup(res.data)
  }
  const confirm = async (e) => {
    e.preventDefault()
    const res = await run(() => (admin.twoFactorEnabled ? authApi.disableTwoFactor({ code }) : authApi.enableTwoFactor({ code })))
    if (res) {
      setSetup(null)
      setCode('')
      reload()
    }
  }

  return (
    <Card className="p-5 lg:col-span-2">
      <div className="flex items-center gap-2">
        <h2 className="font-semibold text-ink-900">Two-step sign-in</h2>
        <Badge tone={admin.twoFactorEnabled ? 'green' : 'gray'}>{admin.twoFactorEnabled ? 'On' : 'Off'}</Badge>
      </div>
      <p className="mt-1 text-sm text-ink-500">
        Asks for a 6-digit code from an authenticator app (Google Authenticator, Microsoft Authenticator, Authy) after your password.
      </p>
      <div className="mt-4 space-y-4">
        <Alert>{state.error}</Alert>
        <Alert tone="success">{state.ok}</Alert>
        {!admin.twoFactorEnabled && !setup ? (
          <Btn onClick={start} loading={state.busy}>Turn on</Btn>
        ) : null}
        {setup ? (
          <div className="space-y-2 rounded-lg bg-ink-50 p-4 text-sm text-ink-700">
            <p>1. In your authenticator app, add an account and choose “Enter a setup key”.</p>
            <p>2. Enter this key (time-based):</p>
            <code className="block rounded bg-white px-3 py-2 font-mono text-base tracking-widest break-all text-ink-900 ring-1 ring-ink-200">
              {setup.secret.match(/.{1,4}/g).join(' ')}
            </code>
            <p>
              On a phone you can <a href={setup.otpauthUrl} className="font-medium text-brand-600 underline">open it directly</a>.
            </p>
            <p>3. Type the 6-digit code it shows below.</p>
          </div>
        ) : null}
        {setup || admin.twoFactorEnabled ? (
          <form onSubmit={confirm} className="flex max-w-sm items-end gap-2" noValidate>
            <Field
              className="flex-1"
              label={admin.twoFactorEnabled ? 'Code to turn it off' : 'Code from the app'}
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              error={state.fieldErrors.code}
            />
            <Btn type="submit" variant={admin.twoFactorEnabled ? 'danger' : 'primary'} loading={state.busy} className="h-10">
              {admin.twoFactorEnabled ? 'Turn off' : 'Confirm'}
            </Btn>
          </form>
        ) : null}
      </div>
    </Card>
  )
}

export default function ProfilePage() {
  const { admin } = useAdminAuth()
  return (
    <>
      <PageHeader title="My profile" description={`Signed in as ${admin.role?.name}.`} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Details />
        <Password />
        <TwoFactor />
      </div>
    </>
  )
}
