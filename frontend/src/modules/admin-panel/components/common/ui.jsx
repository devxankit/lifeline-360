import { useEffect, useId, useRef } from 'react'
import { Loader2, X } from 'lucide-react'
import { cn } from '@/lib/cn'

/** Compact controls for dense admin screens. The website's Button/Field stay marketing-sized. */

const BTN = {
  primary: 'bg-brand-600 text-white hover:bg-brand-700',
  secondary: 'border border-ink-200 bg-white text-ink-800 hover:bg-ink-50',
  danger: 'bg-danger text-white hover:bg-emergency-700',
  ghost: 'text-ink-600 hover:bg-ink-100 hover:text-ink-900',
}

export function Btn({ variant = 'primary', loading = false, icon: Icon, className, children, disabled, ...rest }) {
  return (
    <button
      type="button"
      disabled={disabled || loading}
      className={cn(
        'inline-flex h-9 items-center justify-center gap-2 rounded-lg px-3.5 text-sm font-semibold transition-colors',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 disabled:cursor-not-allowed disabled:opacity-60',
        BTN[variant],
        className
      )}
      {...rest}
    >
      {loading ? <Loader2 size={16} className="animate-spin" /> : Icon ? <Icon size={16} aria-hidden="true" /> : null}
      {children}
    </button>
  )
}

/** Label + input/select/textarea + error, wired for screen readers. */
export function Field({ label, error, hint, as = 'input', className, children, ...rest }) {
  const id = useId()
  const Tag = as
  const describedBy = error ? `${id}-err` : hint ? `${id}-hint` : undefined
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-ink-700">
        {label}
      </label>
      <Tag
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cn(
          'block w-full rounded-lg border bg-white px-3 text-sm text-ink-900 placeholder:text-ink-400',
          'focus:border-brand-500 focus:ring-2 focus:ring-brand-100 focus:outline-none',
          as === 'textarea' ? 'min-h-20 py-2' : 'h-10',
          error ? 'border-danger' : 'border-ink-200'
        )}
        {...rest}
      >
        {children}
      </Tag>
      {error ? (
        <p id={`${id}-err`} className="mt-1 text-xs text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1 text-xs text-ink-500">
          {hint}
        </p>
      ) : null}
    </div>
  )
}

export function Alert({ tone = 'danger', children }) {
  if (!children) return null
  const tones = {
    danger: 'bg-danger-soft text-emergency-800 ring-emergency-200',
    success: 'bg-success-soft text-success ring-success/20',
    info: 'bg-brand-50 text-brand-800 ring-brand-100',
  }
  return (
    <div role={tone === 'danger' ? 'alert' : 'status'} className={cn('rounded-lg px-3.5 py-2.5 text-sm ring-1 ring-inset', tones[tone])}>
      {children}
    </div>
  )
}

const BADGE = {
  green: 'bg-success-soft text-success',
  red: 'bg-danger-soft text-danger',
  amber: 'bg-warning-soft text-warning',
  blue: 'bg-brand-50 text-brand-700',
  gray: 'bg-ink-100 text-ink-600',
}

export function Badge({ tone = 'gray', children }) {
  return <span className={cn('inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold', BADGE[tone])}>{children}</span>
}

export function PageHeader({ title, description, actions }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-ink-900">{title}</h1>
        {description ? <p className="mt-1 text-sm text-ink-500">{description}</p> : null}
      </div>
      {actions ? <div className="flex gap-2">{actions}</div> : null}
    </div>
  )
}

export function Card({ className, children }) {
  return <div className={cn('rounded-xl border border-ink-200 bg-white', className)}>{children}</div>
}

/** Native <dialog>: focus trap, Esc and backdrop for free. */
export function Modal({ open, onClose, title, children, footer, size = 'md' }) {
  const ref = useRef(null)
  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      className={cn(
        'm-auto w-[calc(100%-2rem)] rounded-xl bg-white p-0 shadow-float backdrop:bg-ink-950/40',
        size === 'lg' ? 'max-w-3xl' : 'max-w-lg'
      )}
    >
      {open ? (
        <div className="flex max-h-[85vh] flex-col">
          <div className="flex items-center justify-between border-b border-ink-100 px-5 py-4">
            <h2 className="font-display text-lg font-bold text-ink-900">{title}</h2>
            <button type="button" onClick={onClose} className="rounded-md p-1 text-ink-500 hover:bg-ink-100" aria-label="Close">
              <X size={18} />
            </button>
          </div>
          <div className="overflow-y-auto px-5 py-4">{children}</div>
          {footer ? <div className="flex justify-end gap-2 border-t border-ink-100 px-5 py-3">{footer}</div> : null}
        </div>
      ) : null}
    </dialog>
  )
}

export function Spinner({ className }) {
  return (
    <div className={cn('flex items-center justify-center py-16', className)} role="status" aria-label="Loading">
      <Loader2 className="animate-spin text-brand-600" size={28} />
    </div>
  )
}

export const formatDateTime = (value) =>
  value
    ? new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
    : '—'

/** Accessible on/off switch. */
export function Switch({ checked, onChange, label, description, disabled }) {
  return (
    <label className={cn('flex items-start justify-between gap-4', disabled && 'opacity-60')}>
      <span>
        <span className="block text-sm font-medium text-ink-800">{label}</span>
        {description ? <span className="mt-0.5 block text-xs text-ink-500">{description}</span> : null}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          'relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600',
          checked ? 'bg-brand-600' : 'bg-ink-300'
        )}
      >
        <span className={cn('inline-block h-5 w-5 rounded-full bg-white shadow transition-transform', checked ? 'translate-x-5.5' : 'translate-x-0.5')} />
      </button>
    </label>
  )
}

/** Simple tab bar. tabs: [{ key, label, count? }] */
export function Tabs({ tabs, value, onChange }) {
  return (
    <div role="tablist" className="mb-5 flex gap-1 overflow-x-auto border-b border-ink-200">
      {tabs.map((tab) => (
        <button
          key={tab.key}
          type="button"
          role="tab"
          aria-selected={value === tab.key}
          onClick={() => onChange(tab.key)}
          className={cn(
            '-mb-px border-b-2 px-3 py-2 text-sm font-semibold whitespace-nowrap transition-colors',
            value === tab.key ? 'border-brand-600 text-brand-700' : 'border-transparent text-ink-500 hover:text-ink-800'
          )}
        >
          {tab.label}
          {tab.count ? <span className="ml-1.5 rounded-full bg-brand-50 px-1.5 text-xs text-brand-700">{tab.count}</span> : null}
        </button>
      ))}
    </div>
  )
}

/** Checkbox group for picking several values. options: [{ value, label }] */
export function CheckboxGroup({ label, options, value, onChange, error }) {
  const toggle = (v) => onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v])
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium text-ink-700">{label}</legend>
      <div className="flex flex-wrap gap-x-4 gap-y-2">
        {options.map((o) => (
          <label key={o.value} className="flex items-center gap-1.5 text-sm text-ink-700">
            <input type="checkbox" checked={value.includes(o.value)} onChange={() => toggle(o.value)} className="h-4 w-4 accent-brand-600" />
            {o.label}
          </label>
        ))}
      </div>
      {error ? <p className="mt-1 text-xs text-danger">{error}</p> : null}
    </fieldset>
  )
}
