import {
  Activity,
  Ambulance,
  BadgePercent,
  BarChart3,
  BookOpen,
  CalendarCheck,
  Crown,
  Droplet,
  FileCheck2,
  FileText,
  FlaskConical,
  Globe,
  HandCoins,
  HeartHandshake,
  Inbox,
  LayoutDashboard,
  LifeBuoy,
  Map as MapIcon,
  Bell,
  Pill,
  ScrollText,
  Settings,
  ShieldCheck,
  Smartphone,
  Users,
  Wallet,
} from 'lucide-react'

/**
 * The Master Admin sidebar — every section from docs/BACKEND-MASTER-PLAN.md §2.
 * `permission` hides an item from staff without it. `phase` marks sections not
 * built yet: they open a "coming in Phase N" page so the full structure is
 * visible from day one.
 */
export const NAV_GROUPS = [
  {
    label: 'Overview',
    items: [
      { to: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, permission: 'dashboard.view' },
      { to: 'operations', label: 'Live operations', icon: Activity, permission: 'operations.view' },
    ],
  },
  {
    label: 'People',
    items: [
      { to: 'users', label: 'App users', icon: Users, permission: 'users.view' },
      { to: 'drivers', label: 'Drivers & fleet', icon: Ambulance, permission: 'drivers.view' },
      { to: 'vendors', label: 'Medicine vendors', icon: Pill, permission: 'vendors.view' },
      { to: 'caretakers', label: 'Nurses & caretakers', icon: HeartHandshake, permission: 'caretakers.view' },
      { to: 'labs', label: 'Laboratories', icon: FlaskConical, permission: 'labs.view', phase: 9 },
      { to: 'blood-banks', label: 'Blood banks', icon: Droplet, permission: 'bloodBanks.view', phase: 9 },
      { to: 'kyc', label: 'KYC queue', icon: FileCheck2, permission: 'kyc.view' },
    ],
  },
  {
    label: 'Services',
    items: [
      { to: 'bookings', label: 'Bookings & orders', icon: CalendarCheck, permission: 'bookings.view' },
      { to: 'catalog', label: 'Catalogue', icon: BookOpen, permission: 'catalog.view' },
      { to: 'hospitals', label: 'Hospitals & blood banks', icon: MapIcon, permission: 'catalog.view' },
      { to: 'membership', label: 'Membership', icon: Crown, permission: 'membership.view' },
      { to: 'zones', label: 'Zones & service areas', icon: Globe, permission: 'settings.view' },
    ],
  },
  {
    label: 'Money',
    items: [
      { to: 'pricing', label: 'Pricing & commission', icon: HandCoins, permission: 'pricing.view', phase: 6 },
      { to: 'payments', label: 'Payments & payouts', icon: Wallet, permission: 'payments.view', phase: 6 },
      { to: 'offers', label: 'Offers & coupons', icon: BadgePercent, permission: 'offers.view', phase: 6 },
    ],
  },
  {
    label: 'Content & engagement',
    items: [
      { to: 'website', label: 'Website CMS', icon: Globe, permission: 'content.view' },
      { to: 'app-content', label: 'App content', icon: Smartphone, permission: 'content.view' },
      { to: 'enquiries', label: 'Enquiries & leads', icon: Inbox, permission: 'enquiries.view' },
      { to: 'notifications', label: 'Notifications', icon: Bell, permission: 'notifications.view', phase: 10 },
      { to: 'support', label: 'Support & reviews', icon: LifeBuoy, permission: 'support.view', phase: 10 },
      { to: 'reports', label: 'Reports', icon: BarChart3, permission: 'reports.view', phase: 10 },
    ],
  },
  {
    label: 'System',
    items: [
      { to: 'settings', label: 'Settings', icon: Settings, permission: 'settings.view' },
      { to: 'staff', label: 'Admin staff', icon: ShieldCheck, permission: 'staff.view' },
      { to: 'roles', label: 'Roles & permissions', icon: ScrollText, permission: 'staff.view' },
      { to: 'audit-log', label: 'Audit log', icon: FileText, permission: 'audit.view' },
    ],
  },
]

export const PLACEHOLDER_SECTIONS = NAV_GROUPS.flatMap((g) => g.items).filter((item) => item.phase)
