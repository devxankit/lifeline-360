/**
 * Web versions of the platform APIs the apps call: Alert, Platform, Linking,
 * Dimensions, Vibration, AppState, Keyboard, PermissionsAndroid, PanResponder,
 * StyleSheet and a few no-ops.
 */
import { useEffect, useState } from 'react'
import { flatten } from './style'
import { frameWidth } from './frame-context'

/* ----------------------------------------------------------------- Alert */

export type AlertButton = {
  text?: string
  onPress?: (value?: string) => void
  style?: 'default' | 'cancel' | 'destructive'
}
export type AlertRequest = {
  id: number
  title: string
  message?: string
  buttons: AlertButton[]
  cancelable?: boolean
  onDismiss?: () => void
}

type AlertListener = (queue: AlertRequest[]) => void
let alertQueue: AlertRequest[] = []
let alertId = 0
const alertListeners = new Set<AlertListener>()

function emitAlerts() {
  for (const l of alertListeners) l(alertQueue)
}

export const alertStore = {
  subscribe(l: AlertListener) {
    alertListeners.add(l)
    l(alertQueue)
    return () => {
      alertListeners.delete(l)
    }
  },
  /**
   * Closes the dialog and runs the chosen button straight away, inside the
   * same tap, so buttons that open the camera or file chooser are allowed.
   */
  resolve(id: number, button?: AlertButton) {
    const req = alertQueue.find((a) => a.id === id)
    alertQueue = alertQueue.filter((a) => a.id !== id)
    emitAlerts()
    if (button?.onPress) button.onPress()
    else if (!button) req?.onDismiss?.()
  },
}

export const Alert = {
  alert(
    title: string,
    message?: string,
    buttons?: AlertButton[],
    options?: { cancelable?: boolean; onDismiss?: () => void }
  ) {
    alertQueue = [
      ...alertQueue,
      {
        id: ++alertId,
        title,
        message,
        buttons: buttons?.length ? buttons : [{ text: 'OK' }],
        cancelable: options?.cancelable,
        onDismiss: options?.onDismiss,
      },
    ]
    emitAlerts()
  },
  prompt(title: string, message?: string, callbackOrButtons?: any) {
    const v = window.prompt([title, message].filter(Boolean).join('\n\n'))
    if (typeof callbackOrButtons === 'function') callbackOrButtons(v ?? '')
  },
}

/* -------------------------------------------------------------- Platform */

export const Platform = {
  OS: 'web' as string,
  Version: 0,
  isTV: false,
  isPad: false,
  constants: {},
  select<T>(obj: {
    web?: T
    default?: T
    android?: T
    ios?: T
    native?: T
  }): T | undefined {
    return 'web' in obj
      ? obj.web
      : 'default' in obj
        ? obj.default
        : 'android' in obj
          ? obj.android
          : obj.ios
  },
}

/* --------------------------------------------------------------- Linking */

export const Linking = {
  async openURL(url: string) {
    if (/^(tel|mailto|sms):/i.test(url)) window.location.href = url
    else window.open(url, '_blank', 'noopener,noreferrer')
    return true
  },
  async canOpenURL(_url: string) {
    return true
  },
  async openSettings() {
    return true
  },
  async getInitialURL() {
    return window.location.href
  },
  addEventListener() {
    return { remove() {} }
  },
}

/* ------------------------------------------------------------ Dimensions */

function dims() {
  const w = frameWidth()
  const h = typeof window === 'undefined' ? 844 : window.innerHeight
  const scale = typeof window === 'undefined' ? 2 : window.devicePixelRatio || 1
  return { width: w, height: h, scale, fontScale: 1 }
}

export const Dimensions = {
  get(_which: 'window' | 'screen' = 'window') {
    return dims()
  },
  addEventListener(_type: string, handler: (d: any) => void) {
    const fn = () => handler({ window: dims(), screen: dims() })
    window.addEventListener('resize', fn)
    return { remove: () => window.removeEventListener('resize', fn) }
  },
}

export function useWindowDimensions() {
  const [d, setD] = useState(dims)
  useEffect(() => {
    const fn = () => setD(dims())
    window.addEventListener('resize', fn)
    return () => window.removeEventListener('resize', fn)
  }, [])
  return d
}

export const PixelRatio = {
  get: () => (typeof window === 'undefined' ? 2 : window.devicePixelRatio || 1),
  getFontScale: () => 1,
  roundToNearestPixel: (n: number) => Math.round(n * PixelRatio.get()) / PixelRatio.get(),
  getPixelSizeForLayoutSize: (n: number) => Math.round(n * PixelRatio.get()),
}

/* ------------------------------------------------------------- Vibration */

let vibrateTimer: ReturnType<typeof setInterval> | null = null
let toneTimer: ReturnType<typeof setInterval> | null = null
let audio: AudioContext | null = null

/**
 * Browsers only allow sound after the person has tapped the page, so the
 * audio context is created (unlocked) on the first tap anywhere.
 */
if (typeof window !== 'undefined') {
  const unlock = () => {
    try {
      const Ctx = window.AudioContext || (window as any).webkitAudioContext
      if (Ctx && !audio) audio = new Ctx()
      audio?.resume().catch(() => {})
    } catch {
      /* no audio */
    }
  }
  window.addEventListener('pointerdown', unlock, { capture: true, passive: true })
  window.addEventListener('keydown', unlock, { capture: true, passive: true })
}

/** One two-tone alert chime (urgent but not harsh). */
function chime() {
  if (!audio || audio.state !== 'running') return
  const t0 = audio.currentTime
  for (const [i, freq] of [880, 1175].entries()) {
    const osc = audio.createOscillator()
    const gain = audio.createGain()
    osc.type = 'sine'
    osc.frequency.value = freq
    const start = t0 + i * 0.18
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime(0.25, start + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.16)
    osc.connect(gain).connect(audio.destination)
    osc.start(start)
    osc.stop(start + 0.18)
  }
}

/**
 * Vibration on phones that support it (Android browsers). A repeating alert
 * (new dispatch request or order) also plays a chime, since iPhones and
 * desktops cannot vibrate.
 */
export const Vibration = {
  vibrate(pattern: number | number[] = 400, repeat = false) {
    Vibration.cancel()
    const nav = navigator as Navigator & { vibrate?: (p: number | number[]) => boolean }
    // React Native patterns start with a wait; the web API starts with a vibration.
    const p = Array.isArray(pattern)
      ? pattern[0] === 0
        ? pattern.slice(1)
        : [0, ...pattern]
      : pattern
    const total = Array.isArray(pattern) ? pattern.reduce((a, b) => a + b, 0) : pattern
    try {
      nav.vibrate?.(p)
      if (repeat && nav.vibrate)
        vibrateTimer = setInterval(() => nav.vibrate?.(p), Math.max(total, 300))
    } catch {
      /* not allowed before a tap */
    }
    if (repeat) {
      chime()
      toneTimer = setInterval(chime, Math.max(total, 1200))
    }
  },
  cancel() {
    if (vibrateTimer) clearInterval(vibrateTimer)
    if (toneTimer) clearInterval(toneTimer)
    vibrateTimer = null
    toneTimer = null
    try {
      ;(navigator as any).vibrate?.(0)
    } catch {
      /* ignore */
    }
  },
}

/* -------------------------------------------------------------- AppState */

export const AppState = {
  get currentState() {
    return typeof document !== 'undefined' && document.visibilityState === 'hidden'
      ? 'background'
      : 'active'
  },
  addEventListener(type: string, handler: (s: string) => void) {
    if (type !== 'change') return { remove() {} }
    const fn = () =>
      handler(document.visibilityState === 'hidden' ? 'background' : 'active')
    document.addEventListener('visibilitychange', fn)
    return { remove: () => document.removeEventListener('visibilitychange', fn) }
  },
}

/* -------------------------------------------------------------- Keyboard */

export const Keyboard = {
  dismiss() {
    ;(document.activeElement as HTMLElement | null)?.blur?.()
  },
  addListener() {
    return { remove() {} }
  },
  isVisible: () => false,
}

export const BackHandler = {
  addEventListener() {
    return { remove() {} }
  },
  exitApp() {},
}

export const Share = {
  async share(content: { message?: string; title?: string; url?: string }) {
    const nav = navigator as any
    if (nav.share) {
      try {
        await nav.share({ title: content.title, text: content.message, url: content.url })
        return { action: 'sharedAction' }
      } catch {
        return { action: 'dismissedAction' }
      }
    }
    await navigator.clipboard?.writeText(
      [content.message, content.url].filter(Boolean).join(' ')
    )
    Alert.alert('Copied', 'The details were copied so you can paste them anywhere.')
    return { action: 'sharedAction' }
  },
  sharedAction: 'sharedAction',
  dismissedAction: 'dismissedAction',
}

/* ---------------------------------------------------- PermissionsAndroid */

export const PermissionsAndroid = {
  PERMISSIONS: new Proxy({} as Record<string, string>, { get: (_t, k) => String(k) }),
  RESULTS: { GRANTED: 'granted', DENIED: 'denied', NEVER_ASK_AGAIN: 'never_ask_again' },
  async request() {
    return 'granted'
  },
  async requestMultiple(list: string[]) {
    return Object.fromEntries(list.map((p) => [p, 'granted']))
  },
  async check() {
    return true
  },
}

/* ---------------------------------------------------------- PanResponder */

type Gesture = {
  dx: number
  dy: number
  vx: number
  vy: number
  x0: number
  y0: number
  moveX: number
  moveY: number
  numberActiveTouches: number
  stateID: number
}

export const PanResponder = {
  create(cfg: Record<string, any>) {
    let active = false
    let pending = false
    let startT = 0
    let lastX = 0
    let lastY = 0
    let lastT = 0
    const g: Gesture = {
      dx: 0,
      dy: 0,
      vx: 0,
      vy: 0,
      x0: 0,
      y0: 0,
      moveX: 0,
      moveY: 0,
      numberActiveTouches: 0,
      stateID: Math.random(),
    }
    const evt = (e: PointerEvent | React.PointerEvent) => ({
      nativeEvent: {
        pageX: e.pageX,
        pageY: e.pageY,
        locationX: (e as any).offsetX,
        locationY: (e as any).offsetY,
        timestamp: e.timeStamp,
      },
      persist() {},
    })
    const update = (e: PointerEvent | React.PointerEvent) => {
      const now = performance.now()
      const dt = Math.max(1, now - lastT)
      g.vx = (e.pageX - lastX) / dt
      g.vy = (e.pageY - lastY) / dt
      lastX = e.pageX
      lastY = e.pageY
      lastT = now
      g.dx = e.pageX - g.x0
      g.dy = e.pageY - g.y0
      g.moveX = e.pageX
      g.moveY = e.pageY
    }
    const grant = (e: React.PointerEvent) => {
      active = true
      pending = false
      try {
        ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
      } catch {
        /* ignore */
      }
      cfg.onPanResponderGrant?.(evt(e), g)
    }
    return {
      panHandlers: {
        __touchAction: 'pan-y',
        onPointerDown(e: React.PointerEvent) {
          if (e.pointerType === 'mouse' && e.button !== 0) return
          g.x0 = lastX = e.pageX
          g.y0 = lastY = e.pageY
          g.dx = g.dy = g.vx = g.vy = 0
          g.numberActiveTouches = 1
          startT = lastT = performance.now()
          if (cfg.onStartShouldSetPanResponder?.(evt(e), g) ?? false) grant(e)
          else pending = true
        },
        onPointerMove(e: React.PointerEvent) {
          if (!active && !pending) return
          update(e)
          if (
            !active &&
            pending &&
            (cfg.onMoveShouldSetPanResponder?.(evt(e), g) ?? false)
          )
            grant(e)
          if (active) cfg.onPanResponderMove?.(evt(e), g)
        },
        onPointerUp(e: React.PointerEvent) {
          pending = false
          if (!active) return
          update(e)
          active = false
          g.numberActiveTouches = 0
          cfg.onPanResponderRelease?.(evt(e), g)
          void startT
        },
        onPointerCancel(e: React.PointerEvent) {
          pending = false
          if (!active) return
          active = false
          g.numberActiveTouches = 0
          cfg.onPanResponderTerminate?.(evt(e), g)
        },
      },
    }
  },
}

/* ------------------------------------------------------------ StyleSheet */

export const StyleSheet = {
  create<T extends Record<string, any>>(styles: T): T {
    return styles
  },
  flatten,
  compose: (a: any, b: any) => (a && b ? [a, b] : a || b),
  hairlineWidth: 1,
  absoluteFill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 } as const,
  absoluteFillObject: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  } as const,
}

/* --------------------------------------------------------------- No-ops */

export const I18nManager = {
  isRTL: false,
  allowRTL() {},
  forceRTL() {},
  getConstants: () => ({ isRTL: false }),
}
export const LayoutAnimation = {
  configureNext() {},
  create: () => ({}),
  Presets: { easeInEaseOut: {}, linear: {}, spring: {} },
  Types: {},
  Properties: {},
}
export const UIManager = { setLayoutAnimationEnabledExperimental() {} }
export const InteractionManager = {
  runAfterInteractions(cb?: () => void) {
    const t = setTimeout(() => cb?.(), 0)
    return {
      then: (fn: () => void) => setTimeout(fn, 0),
      done: () => {},
      cancel: () => clearTimeout(t),
    }
  },
}
export const useColorScheme = () => 'light' as const
export const Appearance = {
  getColorScheme: () => 'light',
  addChangeListener: () => ({ remove() {} }),
}
export const DevSettings = { reload: () => window.location.reload() }
export const NativeModules = {} as Record<string, any>
