import { createContext, useContext } from 'react'

/** The phone-width frame's overlay layer: modals and dialogs render here so they stay inside the app column. */
export const PortalContext = createContext<HTMLElement | null>(null)
export const usePortalTarget = () => useContext(PortalContext)

/** Width of the app column (phone width on mobile, capped on desktop). */
export const FRAME_MAX_WIDTH = 430

export function frameWidth() {
  if (typeof window === 'undefined') return 390
  return Math.min(window.innerWidth, FRAME_MAX_WIDTH)
}
