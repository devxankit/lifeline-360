/**
 * Safe-area insets for the web. In a normal browser tab they are 0 (the
 * browser keeps content clear of notches); in an installed home-screen app
 * they come from CSS env(safe-area-inset-*).
 */
import React, { createContext, useContext, useEffect, useState } from 'react'
import { View } from './rn'

export type EdgeInsets = { top: number; right: number; bottom: number; left: number }
const ZERO: EdgeInsets = { top: 0, right: 0, bottom: 0, left: 0 }

function readInsets(): EdgeInsets {
  if (typeof document === 'undefined') return ZERO
  const probe = document.createElement('div')
  probe.style.cssText =
    'position:fixed;visibility:hidden;pointer-events:none;padding-top:env(safe-area-inset-top);padding-right:env(safe-area-inset-right);padding-bottom:env(safe-area-inset-bottom);padding-left:env(safe-area-inset-left)'
  document.body.appendChild(probe)
  const cs = getComputedStyle(probe)
  const v = {
    top: parseFloat(cs.paddingTop) || 0,
    right: parseFloat(cs.paddingRight) || 0,
    bottom: parseFloat(cs.paddingBottom) || 0,
    left: parseFloat(cs.paddingLeft) || 0,
  }
  probe.remove()
  return v
}

const InsetsContext = createContext<EdgeInsets>(ZERO)

export function SafeAreaProvider({
  children,
}: {
  children: React.ReactNode
  style?: any
  initialMetrics?: any
}) {
  const [insets, setInsets] = useState<EdgeInsets>(ZERO)
  useEffect(() => {
    const update = () => setInsets(readInsets())
    update()
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [])
  return <InsetsContext.Provider value={insets}>{children}</InsetsContext.Provider>
}

export const useSafeAreaInsets = () => useContext(InsetsContext)
export const useSafeAreaFrame = () => ({
  x: 0,
  y: 0,
  width: Math.min(window.innerWidth, 430),
  height: window.innerHeight,
})
export const initialWindowMetrics = {
  insets: ZERO,
  frame: { x: 0, y: 0, width: 390, height: 844 },
}

export function SafeAreaView({ edges, style, ...rest }: Record<string, any>) {
  const i = useSafeAreaInsets()
  const all = !edges || edges.length === 0
  const has = (e: string) => all || edges.includes(e)
  return (
    <View
      {...rest}
      style={[
        {
          paddingTop: has('top') ? i.top : 0,
          paddingBottom: has('bottom') ? i.bottom : 0,
          paddingLeft: has('left') ? i.left : 0,
          paddingRight: has('right') ? i.right : 0,
        },
        style,
      ]}
    />
  )
}
