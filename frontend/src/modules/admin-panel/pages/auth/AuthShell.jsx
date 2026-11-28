import { LogoMark } from '@/components/brand/Logo'

export default function AuthShell({ title, subtitle, children }) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-ink-50 px-4 py-10">
      <title>{`${title} · Lifeline 360 Admin`}</title>
      <meta name="robots" content="noindex, nofollow" />
      <div className="w-full max-w-sm">
        <div className="mb-6 flex items-center gap-2.5">
          <LogoMark className="h-9 w-9" />
          <div className="leading-tight">
            <p className="font-display font-bold text-ink-900">Lifeline 360</p>
            <p className="text-xs text-ink-500">Master Admin</p>
          </div>
        </div>
        <div className="rounded-xl border border-ink-200 bg-white p-6 shadow-card">
          <h1 className="font-display text-xl font-bold text-ink-900">{title}</h1>
          {subtitle ? <p className="mt-1 text-sm text-ink-500">{subtitle}</p> : null}
          <div className="mt-5">{children}</div>
        </div>
      </div>
    </main>
  )
}
