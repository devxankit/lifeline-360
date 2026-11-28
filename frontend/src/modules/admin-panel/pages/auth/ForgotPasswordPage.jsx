import { useState } from 'react'
import { Link } from 'react-router-dom'
import { authApi } from '../../services/adminApi'
import { Alert, Btn, Field } from '../../components/common/ui'
import AuthShell from './AuthShell'

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [state, setState] = useState({ busy: false, sent: '', error: '', fieldErrors: {} })

  const submit = async (e) => {
    e.preventDefault()
    setState({ busy: true, sent: '', error: '', fieldErrors: {} })
    try {
      const res = await authApi.forgotPassword({ email })
      setState({ busy: false, sent: res.message, error: '', fieldErrors: {} })
    } catch (err) {
      setState({ busy: false, sent: '', error: err.fieldErrors ? '' : err.message, fieldErrors: err.fieldErrors || {} })
    }
  }

  return (
    <AuthShell title="Reset password" subtitle="We will email you a link to set a new password.">
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Alert>{state.error}</Alert>
        <Alert tone="success">{state.sent}</Alert>
        <Field label="Email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} error={state.fieldErrors.email} />
        <Btn type="submit" loading={state.busy} className="w-full">
          Send reset link
        </Btn>
        <p className="text-center text-sm">
          <Link to="/admin/login" className="font-medium text-brand-600 hover:text-brand-700">
            Back to sign in
          </Link>
        </p>
      </form>
    </AuthShell>
  )
}
