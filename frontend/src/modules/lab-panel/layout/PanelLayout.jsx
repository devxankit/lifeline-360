import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { Bell, CalendarClock, ClipboardList, FileText, FlaskConical, LayoutDashboard, LifeBuoy, LogOut, Menu, TestTubes, UserRound, Users, Wallet, X } from 'lucide-react'
import { cn } from '@/lib/cn'
import { usePanel } from '../context/PanelContext'
import { labApi } from '../api'
import Toasts from '../components/Toasts'

export const BASE = '/lab'

const NAV = [
  { group: 'Overview', items: [{ to: '', label: 'Dashboard', icon: LayoutDashboard, end: true }] },
  {
    group: 'Home collection',
    items: [
      { to: 'bookings', label: 'Bookings', icon: ClipboardList, badge: 'new' },
      { to: 'schedule', label: 'Collection schedule', icon: CalendarClock },
      { to: 'reports', label: 'Reports', icon: FileText, badge: 'pending' },
    ],
  },
  {
    group: 'Lab',
    items: [
      { to: 'tests', label: 'Tests & packages', icon: TestTubes },
      { to: 'patients', label: 'Patients', icon: Users },
      { to: 'payments', label: 'Payments', icon: Wallet },
    ],
  },
  {
    group: 'Account',
    items: [
      { to: 'notifications', label: 'Notifications', icon: Bell, badge: 'unread' },
      { to: 'profile', label: 'Lab profile & KYC', icon: UserRound },
      { to: 'support', label: 'Help & support', icon: LifeBuoy },
    ],
  },
]
const MOBILE_NAV = [
  { to: '', label: 'Home', icon: LayoutDashboard, end: true },
  { to: 'bookings', label: 'Bookings', icon: ClipboardList, badge: 'new' },
  { to: 'schedule', label: 'Schedule', icon: CalendarClock },
  { to: 'reports', label: 'Reports', icon: FileText, badge: 'pending' },
  { to: 'tests', label: 'Tests', icon: TestTubes },
]

export function Logo({ light = false }) {
  return (
    <span className="flex items-center gap-2.5">
      <span className="grid size-9 place-items-center rounded-xl bg-aqua-600 text-white shadow-sm shadow-aqua-600/30">
        <FlaskConical className="size-5" aria-hidden />
      </span>
      <span className="leading-tight">
        <span className={cn('block font-display text-[15px] font-extrabold', light ? 'text-white' : 'text-ink-900')}>Lifeline 360</span>
        <span className={cn('block text-[11px] font-semibold tracking-wide uppercase', light ? 'text-aqua-200' : 'text-aqua-700')}>Laboratory panel</span>
      </span>
    </span>
  )
}

/** New-booking and report-pending counts for the nav badges, kept fresh by the live tick. */
function useCounts() {
  const { tick } = usePanel()
  const [counts, setCounts] = useState({ new: 0, pending: 0 })
  useEffect(() => {
    labApi
      .dashboard()
      .then((d) => setCounts({ new: d.counts.booked, pending: d.counts.sample_collected + d.counts.processing }))
      .catch(() => {})
  }, [tick])
  return counts
}

function NavBadge({ n, tone = 'aqua' }) {
  if (!n) return null
  return <span className={cn('rounded-full px-1.5 text-[11px] leading-5 font-bold text-white tabular-nums', tone === 'red' ? 'bg-emergency-600' : 'bg-aqua-600')}>{n}</span>
}

export default function PanelLayout() {
  const { reg, unread, signOut } = usePanel()
  const c = useCounts()
  const counts = { ...c, unread }
  const [drawer, setDrawer] = useState(false)
  const { pathname } = useLocation()
  useEffect(() => setDrawer(false), [pathname])
  const name = reg?.partner?.displayName || 'Your laboratory'
  const place = [reg?.partner?.area, reg?.partner?.city].filter(Boolean).join(', ')

  const navList = (
    <nav className="flex flex-col gap-4" aria-label="Laboratory panel">
      {NAV.map((g) => (
        <div key={g.group}>
          <p className="px-3 pb-1 text-[11px] font-semibold tracking-wider text-ink-400 uppercase">{g.group}</p>
          <div className="flex flex-col gap-0.5">
            {g.items.map((item) => (
              <NavLink
                key={item.to}
                to={item.to ? `${BASE}/${item.to}` : BASE}
                end={item.end}
                className={({ isActive }) => cn('flex h-10 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition', isActive ? 'bg-aqua-50 text-aqua-800' : 'text-ink-600 hover:bg-ink-50 hover:text-ink-900')}
              >
                <item.icon className="size-[18px]" aria-hidden />
                <span className="flex-1">{item.label}</span>
                <NavBadge n={item.badge ? counts[item.badge] : 0} tone={item.badge === 'unread' ? 'red' : 'aqua'} />
              </NavLink>
            ))}
          </div>
        </div>
      ))}
    </nav>
  )

  const signOutBtn = (
    <button type="button" onClick={signOut} className="flex h-10 w-full items-center gap-3 rounded-xl px-3 text-sm font-semibold text-ink-600 hover:bg-ink-50">
      <LogOut className="size-[18px]" aria-hidden /> Sign out
    </button>
  )

  return (
    <div className="min-h-dvh bg-ink-50/70 font-sans text-ink-900">
      <title>Laboratory panel · Lifeline 360</title>
      <meta name="robots" content="noindex, nofollow" />

      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-ink-100 bg-white lg:flex">
        <div className="px-5 pt-5 pb-4">
          <Link to={BASE}>
            <Logo />
          </Link>
        </div>
        <div className="mx-3 mb-4 rounded-2xl bg-gradient-to-br from-ink-900 to-aqua-900 p-4 text-white">
          <p className="text-[11px] font-semibold tracking-wide text-aqua-200 uppercase">Signed in as</p>
          <p className="mt-1 truncate font-display font-bold">{name}</p>
          {place ? <p className="truncate text-xs text-ink-300">{place}</p> : null}
        </div>
        <div className="flex-1 overflow-y-auto px-3 pb-3">{navList}</div>
        <div className="border-t border-ink-100 p-3">{signOutBtn}</div>
      </aside>

      <header className="sticky top-0 z-20 border-b border-ink-100 bg-white/90 backdrop-blur lg:ml-64">
        <div className="flex h-16 items-center gap-3 px-4 sm:px-6">
          <button type="button" onClick={() => setDrawer(true)} className="grid size-10 place-items-center rounded-xl text-ink-700 hover:bg-ink-100 lg:hidden" aria-label="Open menu">
            <Menu className="size-5" />
          </button>
          <div className="min-w-0 flex-1 lg:hidden">
            <p className="truncate font-display text-[15px] font-extrabold">{name}</p>
            {place ? <p className="truncate text-xs text-ink-500">{place}</p> : null}
          </div>
          <div className="hidden flex-1 lg:block" />
          <Link to={`${BASE}/notifications`} className="relative grid size-10 place-items-center rounded-xl text-ink-700 hover:bg-ink-100" aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}>
            <Bell className="size-5" />
            {unread ? <span className="absolute top-1.5 right-1.5 size-2.5 rounded-full bg-emergency-600 ring-2 ring-white" /> : null}
          </Link>
        </div>
      </header>

      {drawer ? (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button type="button" className="absolute inset-0 bg-ink-950/50" aria-label="Close menu" onClick={() => setDrawer(false)} />
          <div className="absolute inset-y-0 left-0 flex w-[82%] max-w-xs flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between px-4 py-4">
              <Logo />
              <button type="button" onClick={() => setDrawer(false)} className="grid size-9 place-items-center rounded-full hover:bg-ink-100" aria-label="Close menu">
                <X className="size-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-3 pb-3">{navList}</div>
            <div className="border-t border-ink-100 p-3">{signOutBtn}</div>
          </div>
        </div>
      ) : null}

      <main className="px-4 pt-5 pb-28 sm:px-6 lg:ml-64 lg:px-8 lg:pt-7 lg:pb-12">
        <div className="mx-auto max-w-6xl">
          <Outlet />
        </div>
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-ink-100 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden" aria-label="Quick navigation">
        <div className="mx-auto grid max-w-lg grid-cols-5">
          {MOBILE_NAV.map((item) => (
            <NavLink key={item.to} to={item.to ? `${BASE}/${item.to}` : BASE} end={item.end} className={({ isActive }) => cn('relative flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-semibold', isActive ? 'text-aqua-700' : 'text-ink-500')}>
              {({ isActive }) => (
                <>
                  {isActive ? <span className="absolute top-0 h-0.5 w-8 rounded-full bg-aqua-600" aria-hidden /> : null}
                  <span className="relative">
                    <item.icon className="size-[22px]" aria-hidden />
                    {item.badge && counts[item.badge] ? <span className="absolute -top-1.5 -right-2.5 min-w-4 rounded-full bg-aqua-600 px-1 text-center text-[10px] leading-4 font-bold text-white tabular-nums">{counts[item.badge]}</span> : null}
                  </span>
                  {item.label}
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>

      <Toasts />
    </div>
  )
}
