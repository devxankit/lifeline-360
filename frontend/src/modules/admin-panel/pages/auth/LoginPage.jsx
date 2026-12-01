import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAdminAuth } from '../../context/AuthContext'
import { authApi } from '../../services/adminApi'
import { Alert, Btn, Field } from '../../components/common/ui'
import AuthShell from './AuthShell'
import { homePath } from '../../navigation'

export default function LoginPage() {
  const { signedIn } = useAdminAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [form, setForm] = useState({ email: '', password: '' })
  const [ticket, setTicket] = useState(null)
  const [code, setCode] = useState('')
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  const done = (admin) => {
    signedIn(admin)
    navigate(location.state?.from || homePath(admin), { replace: true })
  }

  const run = async (fn) => {
    setBusy(true)
    setErrors({})
    setMessage('')
    try {
      await fn()
    } catch (err) {
      setErrors(err.fieldErrors || {})
      setMessage(err.fieldErrors ? '' : err.message)
    } finally {
      setBusy(false)
    }
  }

  const submitPassword = (e) => {
    e.preventDefault()
    run(async () => {
      const { data } = await authApi.login(form)
      if (data.twoFactorRequired) setTicket(data.ticket)
      else done(data.admin)
    })
  }

  const submitCode = (e) => {
    e.preventDefault()
    run(async () => {
      const { data } = await authApi.verifyTwoFactor({ ticket, code })
      done(data.admin)
    })
  }

  if (ticket) {
    return (
      <AuthShell title="Two-step sign-in" subtitle="Enter the 6-digit code from your authenticator app.">
        <form onSubmit={submitCode} className="space-y-4" noValidate>
          <Alert>{message}</Alert>
          <Field
            label="Authentication code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            autoFocus
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
            error={errors.code}
          />
          <Btn type="submit" loading={busy} className="w-full">
            Verify
          </Btn>
          <button type="button" onClick={() => setTicket(null)} className="w-full text-sm text-ink-500 hover:text-ink-800">
            Back
          </button>
        </form>
      </AuthShell>
    )
  }

  return (
    <AuthShell title="Sign in" subtitle="Admin access only. Activity is logged.">
      <form onSubmit={submitPassword} className="space-y-4" noValidate>
        <Alert>{message}</Alert>
        <Field
          label="Email"
          type="email"
          autoComplete="username"
          autoFocus
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
          error={errors.email}
        />
        <Field
          label="Password"
          type="password"
          autoComplete="current-password"
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
          error={errors.password}
        />
        <Btn type="submit" loading={busy} className="w-full">
          Sign in
        </Btn>
        <p className="text-center text-sm">
          <Link to="/admin/forgot-password" className="font-medium text-brand-600 hover:text-brand-700">
            Forgot password?
          </Link>
        </p>
      </form>
    </AuthShell>
  )
}
