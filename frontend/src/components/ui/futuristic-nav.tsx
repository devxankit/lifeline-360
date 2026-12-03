/**
 * LumaBar: a glassy pill-shaped bottom navigation with a glowing, spring-animated
 * indicator behind the active icon, a scale-up on the active item and hover
 * tooltips.
 *
 * Used as the bottom tab bar of the User (/app), Driver (/driver) and Partner
 * (/partner) web apps. With no props it renders the original demo: six sample
 * items, its own state, floating at the bottom of the page.
 *
 * Animations use `motion` (framer-motion's successor, same API), already in the
 * project; reduced motion is honoured through the app-wide MotionConfig.
 */
import React, { useLayoutEffect, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { Bell, Bookmark, Home, Search, Settings, User } from 'lucide-react'

export interface LumaBarItem {
  /** Stable key (defaults to the index). */
  key?: string | number
  label: string
  icon: React.ReactNode
  /** Count shown as a red dot on the icon (hidden when 0). */
  badge?: number
}

export interface LumaBarProps {
  items?: LumaBarItem[]
  /** Active index. Omit to let the bar manage it. */
  active?: number
  onSelect?: (index: number) => void
  /** 'fixed' floats over the page (original); 'inline' docks at the bottom of its container. */
  placement?: 'fixed' | 'inline'
  /**
   * Active-tab indicator: 'glow' (default) is a blurred gradient glow with the
   * active icon scaled up; 'soft' is a solid soft-coloured pill behind a
   * normal-sized icon, on an opaque white bar.
   */
  indicator?: 'glow' | 'soft'
  /** Pill colour behind the active icon ('soft' indicator). */
  indicatorColor?: string
  /** Glow gradient colours (left → right), 'glow' indicator. */
  glowFrom?: string
  glowTo?: string
  /** Icon colours. */
  activeColor?: string
  inactiveColor?: string
  hoverColor?: string
  /** Extra space below the bar (device safe area), inline placement only. */
  bottomInset?: number
  /**
   * Stretch the pill across the container with an equal slot per item.
   * Defaults to true for the inline (in-app) bar, false for the floating demo.
   */
  fullWidth?: boolean
  /** Accessible name of the navigation. */
  ariaLabel?: string
  className?: string
}

const DEMO_ITEMS: LumaBarItem[] = [
  { key: 0, icon: <Home size={24} />, label: 'Home' },
  { key: 1, icon: <Search size={24} />, label: 'Search' },
  { key: 2, icon: <Bell size={24} />, label: 'Alerts' },
  { key: 3, icon: <User size={24} />, label: 'Profile' },
  { key: 4, icon: <Bookmark size={24} />, label: 'Saved' },
  { key: 5, icon: <Settings size={24} />, label: 'Settings' },
]

const SPRING = { type: 'spring', stiffness: 500, damping: 30 } as const

export default function LumaBar({
  items = DEMO_ITEMS,
  active: activeProp,
  onSelect,
  placement = 'fixed',
  indicator = 'glow',
  indicatorColor = '#EEEDFC',
  glowFrom = '#60a5fa',
  glowTo = '#a855f7',
  activeColor = '#4b5563',
  inactiveColor = '#4b5563',
  hoverColor = '#3b82f6',
  bottomInset = 0,
  fullWidth,
  ariaLabel = 'Main',
  className = '',
}: LumaBarProps) {
  const wide = fullWidth ?? placement === 'inline'
  const [ownActive, setOwnActive] = useState(0)
  const active = activeProp ?? ownActive
  const select = (i: number) => {
    if (activeProp === undefined) setOwnActive(i)
    onSelect?.(i)
  }

  // Five or more items get a tighter layout so the bar fits a 360px phone.
  const compact = items.length >= 5
  const btn = compact ? 'h-12 w-12' : 'h-[52px] w-[52px]'
  // A wider bar gets a wider glow so it fills each item's slot.
  const glowW = wide ? (compact ? 80 : 96) : 64
  const soft = indicator === 'soft'
  const pillW = wide ? (compact ? 56 : 64) : 52
  // The glow look enlarges the active icon; the soft pill keeps it near size.
  const activeScale = soft ? 1.06 : 1.4
  const hoverScale = soft ? 1.1 : 1.2

  // The glow follows the centre of the active item.
  const pill = useRef<HTMLDivElement>(null)
  const refs = useRef<(HTMLDivElement | null)[]>([])
  const [glowX, setGlowX] = useState<number | null>(null)
  useLayoutEffect(() => {
    const measure = () => {
      const el = refs.current[active]
      if (el) setGlowX(el.offsetLeft + el.offsetWidth / 2)
    }
    measure()
    const ro = new ResizeObserver(measure)
    if (pill.current) ro.observe(pill.current)
    return () => ro.disconnect()
  }, [active, items.length])

  const bar = (
    <div
      ref={pill}
      role="tablist"
      aria-label={ariaLabel}
      className={`relative flex items-center rounded-full border ${
        soft
          ? 'border-slate-200/90 bg-white/95 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_10px_28px_rgba(15,23,42,0.10)] backdrop-blur-xl'
          : 'border-gray-200/60 bg-white/60 shadow-xl backdrop-blur-2xl'
      } ${
        wide
          ? 'w-full justify-between px-2 py-2'
          : `justify-center py-2 ${compact ? 'gap-2 px-3' : 'gap-4 px-4'}`
      }`}
    >
      {/* Active indicator (clipped to the pill; tooltips are not) */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-full">
        {soft ? (
          <motion.div
            aria-hidden
            className="absolute top-1/2 left-0 -mt-[22px] h-11 rounded-full"
            style={{ width: pillW, marginLeft: -pillW / 2, backgroundColor: indicatorColor }}
            initial={false}
            animate={{ x: glowX ?? 0, opacity: glowX == null ? 0 : 1 }}
            transition={SPRING}
          />
        ) : (
          <motion.div
            aria-hidden
            className="absolute top-1/2 left-0 -mt-8 h-16 rounded-full blur-2xl"
            style={{
              width: glowW,
              marginLeft: -glowW / 2,
              backgroundImage: `linear-gradient(to right, ${glowFrom}, ${glowTo})`,
            }}
            initial={false}
            animate={{ x: glowX ?? 0, opacity: glowX == null ? 0 : 1 }}
            transition={SPRING}
          />
        )}
      </div>

      {items.map((item, index) => {
        const isActive = index === active
        return (
          <div
            key={item.key ?? index}
            ref={(el) => {
              refs.current[index] = el
            }}
            className={`group relative z-10 flex flex-col items-center ${wide ? 'flex-1' : ''}`}
          >
            <motion.button
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-label={item.badge ? `${item.label}, ${item.badge} new` : item.label}
              onClick={() => select(index)}
              whileHover={{ scale: isActive ? activeScale : hoverScale }}
              animate={{ scale: isActive ? activeScale : 1 }}
              transition={SPRING}
              className={`relative flex ${btn} cursor-pointer items-center justify-center rounded-full text-(--luma-fg) outline-none hover:text-(--luma-hover) focus-visible:ring-2 focus-visible:ring-(--luma-active)`}
              style={
                {
                  '--luma-fg': isActive ? activeColor : inactiveColor,
                  '--luma-hover': isActive ? activeColor : hoverColor,
                  '--luma-active': activeColor,
                  WebkitTapHighlightColor: 'transparent',
                } as React.CSSProperties
              }
            >
              {item.icon}
              {item.badge ? (
                <span className="luma-strong absolute top-1.5 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[9.5px] leading-none text-white ring-2 ring-white">
                  {item.badge > 99 ? '99+' : item.badge}
                </span>
              ) : null}
            </motion.button>

            {/* Tooltip (pointer hover or keyboard focus) */}
            <span
              aria-hidden
              className="luma-strong pointer-events-none absolute bottom-full mb-2 rounded-md bg-gray-700 px-2 py-1 text-xs whitespace-nowrap text-white opacity-0 transition-opacity group-hover:opacity-100 group-has-[:focus-visible]:opacity-100"
            >
              {item.label}
            </span>
          </div>
        )
      })}
    </div>
  )

  if (placement === 'inline') {
    return (
      <nav
        aria-label={ariaLabel}
        className={`relative flex shrink-0 justify-center px-3 pt-2 ${className}`}
        style={{ paddingBottom: Math.max(bottomInset, 12) }}
      >
        {bar}
      </nav>
    )
  }
  return (
    <nav
      aria-label={ariaLabel}
      className={`fixed bottom-6 left-1/2 z-50 -translate-x-1/2 ${className}`}
    >
      {bar}
    </nav>
  )
}
