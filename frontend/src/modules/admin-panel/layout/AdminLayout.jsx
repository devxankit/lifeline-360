import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { ChevronDown, LogOut, Menu, UserRound, X } from 'lucide-react'
import { LogoMark } from '@/components/brand/Logo'
import { cn } from '@/lib/cn'
import { useAdminAuth } from '../context/AuthContext'
import { NAV_GROUPS, homePath } from '../navigation'

function Sidebar({ onNavigate }) {
  const { can } = useAdminAuth()
  return (
    <nav aria-label="Admin sections" className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
      {NAV_GROUPS.map((group) => {
        const items = group.items.filter((item) => can(item.permission))
        if (!items.length) return null
        return (
          <div key={group.label}>
            <p className="px-3 pb-1.5 text-[0.6875rem] font-semibold tracking-wider text-ink-400 uppercase">{group.label}</p>
            <ul className="space-y-0.5">
              {items.map(({ to, label, icon: Icon, phase }) => (
                <li key={to}>
                  <NavLink
                    to={`/admin/${to}`}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                        isActive ? 'bg-brand-50 text-brand-700' : 'text-ink-600 hover:bg-ink-100 hover:text-ink-900'
                      )
                    }
                  >
                    <Icon size={17} aria-hidden="true" />
                    <span className="flex-1 truncate">{label}</span>
                    {phase ? <span className="text-[0.625rem] font-semibold text-ink-400">Soon</span> : null}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        )
      })}
    </nav>
  )
}

function Brand() {
  const { admin } = useAdminAuth()
  return (
    <Link to={homePath(admin)} className="flex items-center gap-2.5 px-5 py-4">
      <LogoMark className="h-8 w-8" />
      <span className="leading-tight">
        <span className="block font-display text-[0.9375rem] font-bold text-ink-900">Lifeline 360</span>
        <span className="block text-xs text-ink-500">{admin?.scope ? 'Partner panel' : 'Master Admin'}</span>
      </span>
    </Link>
  )
}

function UserMenu() {
  const { admin, logout } = useAdminAuth()
  const [open, setOpen] = useState(false)
  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-ink-100"
      >
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-600 text-sm font-bold text-white">
          {admin?.name?.[0]?.toUpperCase()}
        </span>
        <span className="hidden text-left leading-tight sm:block">
          <span className="block font-semibold text-ink-900">{admin?.name}</span>
          <span className="block text-xs text-ink-500">{admin?.role?.name}</span>
        </span>
        <ChevronDown size={16} className="text-ink-400" />
      </button>
      {open ? (
        <div className="absolute right-0 z-20 mt-1 w-48 rounded-lg border border-ink-200 bg-white py-1 shadow-float" onMouseLeave={() => setOpen(false)}>
          <Link to="/admin/profile" onClick={() => setOpen(false)} className="flex items-center gap-2 px-3 py-2 text-sm text-ink-700 hover:bg-ink-50">
            <UserRound size={16} /> My profile
          </Link>
          <button type="button" onClick={logout} className="flex w-full items-center gap-2 px-3 py-2 text-sm text-danger hover:bg-danger-soft">
            <LogOut size={16} /> Sign out
          </button>
        </div>
      ) : null}
    </div>
  )
}

export default function AdminLayout() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const { pathname } = useLocation()
  useEffect(() => setMobileOpen(false), [pathname])

  return (
    <div className="flex min-h-dvh bg-ink-50">
      <title>Admin · Lifeline 360</title>
      <meta name="robots" content="noindex, nofollow" />

      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-ink-200 bg-white lg:flex">
        <Brand />
        <Sidebar />
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button type="button" aria-label="Close menu" className="absolute inset-0 bg-ink-950/40" onClick={() => setMobileOpen(false)} />
          <aside className="relative flex h-full w-72 flex-col bg-white">
            <div className="flex items-center justify-between pr-3">
              <Brand />
              <button type="button" onClick={() => setMobileOpen(false)} className="rounded-md p-1.5 hover:bg-ink-100" aria-label="Close menu">
                <X size={20} />
              </button>
            </div>
            <Sidebar onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-10 flex h-16 items-center justify-between border-b border-ink-200 bg-white/90 px-4 backdrop-blur sm:px-6">
          <button type="button" onClick={() => setMobileOpen(true)} className="rounded-md p-1.5 hover:bg-ink-100 lg:hidden" aria-label="Open menu">
            <Menu size={22} />
          </button>
          <div className="flex-1" />
          <UserMenu />
        </header>
        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
