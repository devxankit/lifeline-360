import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Keeps a half-filled registration form on the server while the person types.
 *
 * `value` is the form state; `save(value)` sends it (PUT /partner/profile/draft)
 * and resolves to the server's reply. Saves `delay` ms after the last change,
 * never on the first render (that's what was loaded), and once more when the
 * tab is hidden or closed. `flush()` saves now (e.g. on "Continue").
 *
 * Returns { state: 'idle' | 'saving' | 'saved' | 'error', savedAt, flush }.
 */
export default function useDraftAutosave(value, save, { enabled = true, delay = 1500, onSaved } = {}) {
  const [state, setState] = useState('idle')
  const [savedAt, setSavedAt] = useState(null)
  const latest = useRef(value)
  const lastSent = useRef(JSON.stringify(value))
  const saveRef = useRef(save)
  const onSavedRef = useRef(onSaved)
  saveRef.current = save
  onSavedRef.current = onSaved
  latest.current = value

  const flush = useCallback(async () => {
    const body = JSON.stringify(latest.current)
    if (body === lastSent.current) return null
    lastSent.current = body
    setState('saving')
    try {
      const reply = await saveRef.current(latest.current)
      setState('saved')
      setSavedAt(new Date())
      onSavedRef.current?.(reply)
      return reply
    } catch {
      // Let the next change (or flush) try again.
      lastSent.current = ''
      setState('error')
      return null
    }
  }, [])

  const serialized = JSON.stringify(value)
  useEffect(() => {
    if (!enabled || serialized === lastSent.current) return undefined
    const t = setTimeout(flush, delay)
    return () => clearTimeout(t)
  }, [serialized, enabled, delay, flush])

  // Leaving the page: save what's left rather than losing it.
  useEffect(() => {
    if (!enabled) return undefined
    const onHide = () => {
      if (document.visibilityState === 'hidden') flush()
    }
    document.addEventListener('visibilitychange', onHide)
    window.addEventListener('pagehide', flush)
    return () => {
      document.removeEventListener('visibilitychange', onHide)
      window.removeEventListener('pagehide', flush)
    }
  }, [enabled, flush])

  return { state, savedAt, flush }
}
