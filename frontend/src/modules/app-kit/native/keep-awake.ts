/** Keeps the screen on while a component is shown (Screen Wake Lock API; silently does nothing where unsupported). */
import { useEffect } from 'react'

type Sentinel = { release: () => Promise<void> }
let holders = 0
let sentinel: Sentinel | null = null

async function acquire() {
  try {
    const wl = (navigator as any).wakeLock
    if (!wl || sentinel || document.visibilityState !== 'visible') return
    sentinel = await wl.request('screen')
    ;(sentinel as any).addEventListener?.('release', () => {
      sentinel = null
    })
  } catch {
    sentinel = null
  }
}

function onVisible() {
  if (holders > 0 && document.visibilityState === 'visible') acquire()
}

export function activateKeepAwake() {
  holders++
  if (holders === 1) document.addEventListener('visibilitychange', onVisible)
  acquire()
}

export function deactivateKeepAwake() {
  holders = Math.max(0, holders - 1)
  if (holders === 0) {
    document.removeEventListener('visibilitychange', onVisible)
    sentinel?.release().catch(() => {})
    sentinel = null
  }
}

export function useKeepAwake() {
  useEffect(() => {
    activateKeepAwake()
    return () => deactivateKeepAwake()
  }, [])
}

export default function KeepAwake() {
  useKeepAwake()
  return null
}
