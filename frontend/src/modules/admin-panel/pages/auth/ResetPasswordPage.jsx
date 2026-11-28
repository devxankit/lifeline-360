import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { authApi } from '../../services/adminApi'
import { Alert, Btn, Field } from '../../components/common/ui'
import { PASSWORD_HINT } from '../../constants'
import AuthShell from './AuthShell'

export default function ResetPasswordPage() {
  const [params] = useSearchParams()
  const token = params.get('token') || ''
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [state, setState] = useState({ busy: false, done: '', error: '', fieldErrors: {} })

  const submit = async (e) => {
    e.preventDefault()
    if (password !== confirm) {
      setState((s) => ({ ...s, fieldErrors: { confirm: 'Passwords do not match' } }))
      return
    }
    setState({ busy: true, done: '', error: '', fieldErrors: {} })
    try {
      const res = await authApi.resetPassword({ token, password })
      setState({ busy: false, done: res.message, error: '', fieldErrors: {} })
    } catch (err) {
      setState({ busy: false, done: '', error: err.fieldErrors?.token || (err.fieldErrors ? '' : err.message), fieldErrors: err.fieldErrors || {} })
    }
  }

  if (!token) {
    return (
      <AuthShell title="Link not valid">
        <Alert>This reset link is incomplete. Request a new one.</Alert>
        <Link to="/admin/forgot-password" className="mt-4 block text-center text-sm font-medium text-brand-600">
          Request a new link
        </Link>
      </AuthShell>
    )
  }

  return (
    <AuthShell title="Choose a new password">
      {state.done ? (
        <div className="space-y-4">
          <Alert tone="success">{state.done}</Alert>
          <Link to="/admin/login" className="block text-center text-sm font-medium text-brand-600">
            Go to sign in
          </Link>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4" noValidate>
          <Alert>{state.error}</Alert>
          <Field label="New password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} error={state.fieldErrors.password} hint={PASSWORD_HINT} />
          <Field label="Confirm password" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} error={state.fieldErrors.confirm} />
          <Btn type="submit" loading={state.busy} className="w-full">
            Set password
          </Btn>
        </form>
      )}
    </AuthShell>
  )
}
