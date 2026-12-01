/**
 * The frame every web app renders in: a phone-width column (full width on
 * phones, centred on larger screens) with an overlay layer for modals and the
 * native-style alert dialog.
 */
import React, { useEffect, useRef, useState } from 'react'
import './app-kit.css'
import { PortalContext } from './rn/frame-context'
import { alertStore, type AlertRequest } from './rn/apis'

function AlertHost() {
  const [queue, setQueue] = useState<AlertRequest[]>([])
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => alertStore.subscribe(setQueue), [])
  const current = queue[0]

  useEffect(() => {
    if (!current) return
    // Focus the dialog (not a button) so screen readers announce it and no focus ring flashes after a tap.
    box.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      const cancel = current.buttons.find((b) => b.style === 'cancel')
      if (cancel) alertStore.resolve(current.id, cancel)
      else if (current.buttons.length <= 1)
        alertStore.resolve(current.id, current.buttons[0])
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [current])

  if (!current) return null
  // Android shows the cancel action first; three or more actions stack vertically.
  const buttons = [...current.buttons].sort((a, b) =>
    a.style === 'cancel' ? -1 : b.style === 'cancel' ? 1 : 0
  )
  const stacked = buttons.length > 2 || buttons.some((b) => (b.text ?? '').length > 16)
  return (
    <div
      className="ll-alert-backdrop"
      onClick={() => {
        if (current.cancelable) alertStore.resolve(current.id)
      }}
    >
      <div
        ref={box}
        tabIndex={-1}
        className="ll-alert"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={`ll-alert-${current.id}`}
        onClick={(e) => e.stopPropagation()}
      >
        <p className="ll-alert-title" id={`ll-alert-${current.id}`}>
          {current.title}
        </p>
        {current.message ? <p className="ll-alert-message">{current.message}</p> : null}
        <div className={`ll-alert-actions${stacked ? ' stacked' : ''}`}>
          {buttons.map((b, i) => (
            <button
              key={`${b.text}-${i}`}
              type="button"
              className={`ll-alert-btn${b.style === 'cancel' ? ' cancel' : b.style === 'destructive' ? ' destructive' : ''}`}
              onClick={() => alertStore.resolve(current.id, b)}
            >
              {b.text ?? 'OK'}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

export default function AppFrame({
  children,
  title,
  themeColor = '#128078',
}: {
  children: React.ReactNode
  title: string
  themeColor?: string
}) {
  const [overlay, setOverlay] = useState<HTMLElement | null>(null)

  useEffect(() => {
    const prevTitle = document.title
    document.title = title
    const meta = document.querySelector('meta[name="theme-color"]')
    const prevColor = meta?.getAttribute('content')
    meta?.setAttribute('content', themeColor)
    // The apps own the whole viewport: no page scroll or rubber-banding behind them.
    const html = document.documentElement
    const prevOverflow = html.style.overflow
    html.style.overflow = 'hidden'
    return () => {
      document.title = prevTitle
      if (prevColor) meta?.setAttribute('content', prevColor)
      html.style.overflow = prevOverflow
    }
  }, [title, themeColor])

  return (
    <div className="ll-shell">
      <div className="ll-device">
        <PortalContext.Provider value={overlay}>
          {children}
          <div className="ll-overlay-root" ref={setOverlay}>
            <AlertHost />
          </div>
        </PortalContext.Provider>
      </div>
    </div>
  )
}
