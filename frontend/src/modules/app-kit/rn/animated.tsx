/**
 * A small Animated implementation for the web: Value, interpolate, timing,
 * spring, loop, parallel, sequence, delay and animated components. Animated
 * components re-render when a value they use changes.
 */
import React, { forwardRef, useEffect, useReducer } from 'react'
import { AnimatedNode } from './animated-node'
import { animatedNodesIn } from './style'
import { Image, ScrollView, Text, View } from './primitives'

/* ----------------------------------------------------------------- Easing */

function bezier(x1: number, y1: number, x2: number, y2: number) {
  const cx = 3 * x1
  const bx = 3 * (x2 - x1) - cx
  const ax = 1 - cx - bx
  const cy = 3 * y1
  const by = 3 * (y2 - y1) - cy
  const ay = 1 - cy - by
  const sx = (t: number) => ((ax * t + bx) * t + cx) * t
  const sy = (t: number) => ((ay * t + by) * t + cy) * t
  const dx = (t: number) => (3 * ax * t + 2 * bx) * t + cx
  const solve = (x: number) => {
    let t = x
    for (let i = 0; i < 8; i++) {
      const e = sx(t) - x
      if (Math.abs(e) < 1e-6) return t
      const d = dx(t)
      if (Math.abs(d) < 1e-6) break
      t -= e / d
    }
    let lo = 0
    let hi = 1
    t = x
    while (lo < hi) {
      const v = sx(t)
      if (Math.abs(v - x) < 1e-6) return t
      if (x > v) lo = t
      else hi = t
      t = (hi - lo) / 2 + lo
      if (hi - lo < 1e-6) break
    }
    return t
  }
  return (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : sy(solve(x)))
}

type EasingFn = (t: number) => number

export const Easing = {
  linear: (t: number) => t,
  ease: bezier(0.42, 0, 1, 1),
  quad: (t: number) => t * t,
  cubic: (t: number) => t * t * t,
  poly: (n: number) => (t: number) => Math.pow(t, n),
  sin: (t: number) => 1 - Math.cos((t * Math.PI) / 2),
  circle: (t: number) => 1 - Math.sqrt(1 - t * t),
  exp: (t: number) => Math.pow(2, 10 * (t - 1)),
  back:
    (s = 1.70158) =>
    (t: number) =>
      t * t * ((s + 1) * t - s),
  elastic: (bounciness = 1) => {
    const p = bounciness * Math.PI
    return (t: number) => 1 - Math.pow(Math.cos((t * Math.PI) / 2), 3) * Math.cos(t * p)
  },
  bounce: (t: number) => {
    if (t < 1 / 2.75) return 7.5625 * t * t
    if (t < 2 / 2.75) return 7.5625 * (t -= 1.5 / 2.75) * t + 0.75
    if (t < 2.5 / 2.75) return 7.5625 * (t -= 2.25 / 2.75) * t + 0.9375
    return 7.5625 * (t -= 2.625 / 2.75) * t + 0.984375
  },
  bezier,
  in: (f: EasingFn) => f,
  out: (f: EasingFn) => (t: number) => 1 - f(1 - t),
  inOut: (f: EasingFn) => (t: number) =>
    t < 0.5 ? f(t * 2) / 2 : 1 - f((1 - t) * 2) / 2,
}

/* ------------------------------------------------------------------ Nodes */

type Interp = {
  inputRange: number[]
  outputRange: (number | string)[]
  extrapolate?: 'extend' | 'clamp' | 'identity'
  extrapolateLeft?: 'extend' | 'clamp' | 'identity'
  extrapolateRight?: 'extend' | 'clamp' | 'identity'
  easing?: EasingFn
}

const NUM = /[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/gi

function interpolateValue(x: number, cfg: Interp): number | string {
  const { inputRange: inR, outputRange: outR } = cfg
  let i = 1
  while (i < inR.length - 1 && x > inR[i]) i++
  const a = inR[i - 1]
  const b = inR[i]
  const left = cfg.extrapolateLeft ?? cfg.extrapolate ?? 'extend'
  const right = cfg.extrapolateRight ?? cfg.extrapolate ?? 'extend'
  let t = b === a ? 0 : (x - a) / (b - a)
  if (x < inR[0]) {
    if (left === 'clamp') t = 0
    else if (left === 'identity') return x
  }
  if (x > inR[inR.length - 1]) {
    if (right === 'clamp') t = 1
    else if (right === 'identity') return x
  }
  if (cfg.easing) t = cfg.easing(t)
  const oa = outR[i - 1]
  const ob = outR[i]
  if (typeof oa === 'number' && typeof ob === 'number') return oa + (ob - oa) * t
  // Strings such as '0deg' → '360deg' or 'rgba(…)': interpolate every number inside.
  const sa = String(oa)
  const nb = String(ob).match(NUM) || []
  let k = 0
  return sa.replace(NUM, (m) => {
    const from = parseFloat(m)
    const to = parseFloat(nb[k++] ?? m)
    const v = from + (to - from) * t
    return /rgba?\(/.test(sa) && k <= 3 ? String(Math.round(v)) : String(v)
  })
}

class AnimatedInterpolation extends AnimatedNode {
  private parent: AnimatedNode
  private cfg: Interp
  constructor(parent: AnimatedNode, cfg: Interp) {
    super()
    this.parent = parent
    this.cfg = cfg
  }
  __getValue() {
    return interpolateValue(Number(this.parent.__getValue()), this.cfg)
  }
  __subscribe(cb: () => void) {
    return this.parent.__subscribe(cb)
  }
  interpolate(cfg: Interp): AnimatedInterpolation {
    return new AnimatedInterpolation(this, cfg)
  }
}

type Running = { stop: () => void }

export class AnimatedValue extends AnimatedNode {
  _value: number
  _offset = 0
  _animation: Running | null = null
  constructor(value = 0) {
    super()
    this._value = value
  }
  __getValue() {
    return this._value + this._offset
  }
  setValue(v: number) {
    this.stopAnimation()
    this._value = v
    this.__notify()
  }
  setOffset(o: number) {
    this._offset = o
    this.__notify()
  }
  flattenOffset() {
    this._value += this._offset
    this._offset = 0
  }
  extractOffset() {
    this._offset += this._value
    this._value = 0
  }
  /** Internal: set without stopping the running animation. */
  __set(v: number) {
    this._value = v
    this.__notify()
  }
  stopAnimation(cb?: (v: number) => void) {
    if (this._animation) {
      const a = this._animation
      this._animation = null
      a.stop()
    }
    cb?.(this.__getValue())
  }
  resetAnimation(cb?: (v: number) => void) {
    this.stopAnimation(cb)
  }
  interpolate(cfg: Interp): AnimatedInterpolation {
    return new AnimatedInterpolation(this, cfg)
  }
}

class AnimatedValueXY {
  x: AnimatedValue
  y: AnimatedValue
  constructor(v: { x: number; y: number } = { x: 0, y: 0 }) {
    this.x = new AnimatedValue(v.x)
    this.y = new AnimatedValue(v.y)
  }
  setValue(v: { x: number; y: number }) {
    this.x.setValue(v.x)
    this.y.setValue(v.y)
  }
  getTranslateTransform() {
    return [{ translateX: this.x }, { translateY: this.y }]
  }
  getLayout() {
    return { left: this.x, top: this.y }
  }
  stopAnimation(cb?: (v: { x: number; y: number }) => void) {
    this.x.stopAnimation()
    this.y.stopAnimation()
    cb?.({ x: this.x.__getValue(), y: this.y.__getValue() })
  }
}

/* ------------------------------------------------------------- Animations */

type EndResult = { finished: boolean }
type EndCb = ((r: EndResult) => void) | undefined

export type CompositeAnimation = {
  start: (cb?: EndCb) => void
  stop: () => void
  reset: () => void
}

function timing(
  value: AnimatedValue,
  cfg: {
    toValue: number
    duration?: number
    easing?: EasingFn
    delay?: number
    useNativeDriver?: boolean
  }
): CompositeAnimation {
  let raf = 0
  let timer: ReturnType<typeof setTimeout> | null = null
  let from = value._value
  let done: EndCb
  let active = false
  const finish = (finished: boolean) => {
    if (!active) return
    active = false
    cancelAnimationFrame(raf)
    if (timer) clearTimeout(timer)
    if (value._animation === running) value._animation = null
    done?.({ finished })
  }
  const running: Running = { stop: () => finish(false) }
  return {
    start(cb) {
      done = cb
      value.stopAnimation()
      active = true
      value._animation = running
      const duration = cfg.duration ?? 500
      const easing = cfg.easing ?? Easing.inOut(Easing.ease)
      const begin = () => {
        from = value._value
        const t0 = performance.now()
        const step = (now: number) => {
          if (!active) return
          const p = duration <= 0 ? 1 : Math.min(1, (now - t0) / duration)
          value.__set(from + (cfg.toValue - from) * easing(p))
          if (p < 1) raf = requestAnimationFrame(step)
          else finish(true)
        }
        raf = requestAnimationFrame(step)
      }
      if (cfg.delay) timer = setTimeout(begin, cfg.delay)
      else begin()
    },
    stop: () => finish(false),
    reset() {
      finish(false)
      value.__set(from)
    },
  }
}

function spring(
  value: AnimatedValue,
  cfg: {
    toValue: number
    friction?: number
    tension?: number
    bounciness?: number
    speed?: number
    stiffness?: number
    damping?: number
    mass?: number
    velocity?: number
    delay?: number
    useNativeDriver?: boolean
  }
): CompositeAnimation {
  // Map RN's (friction, tension) / (bounciness, speed) onto a damped spring.
  let stiffness = cfg.stiffness
  let damping = cfg.damping
  if (stiffness == null || damping == null) {
    if (cfg.bounciness != null || cfg.speed != null) {
      const b = cfg.bounciness ?? 8
      const sp = cfg.speed ?? 12
      stiffness = 120 + sp * 12
      damping = Math.max(6, 30 - b * 1.6)
    } else {
      const tension = cfg.tension ?? 40
      const friction = cfg.friction ?? 7
      stiffness = (tension - 30) * 3.62 + 194
      damping = (friction - 8) * 3 + 25
    }
  }
  const mass = cfg.mass ?? 1
  let raf = 0
  let active = false
  let from = value._value
  let done: EndCb
  const finish = (finished: boolean) => {
    if (!active) return
    active = false
    cancelAnimationFrame(raf)
    if (value._animation === running) value._animation = null
    done?.({ finished })
  }
  const running: Running = { stop: () => finish(false) }
  return {
    start(cb) {
      done = cb
      value.stopAnimation()
      active = true
      value._animation = running
      from = value._value
      let x = value._value
      let v = cfg.velocity ?? 0
      let last = performance.now()
      const step = (now: number) => {
        if (!active) return
        let dt = Math.min(0.064, (now - last) / 1000)
        last = now
        // Sub-step for stability.
        while (dt > 0) {
          const h = Math.min(dt, 0.004)
          const force = -stiffness! * (x - cfg.toValue) - damping! * v
          v += (force / mass) * h
          x += v * h
          dt -= h
        }
        const resting = Math.abs(v) < 0.01 && Math.abs(x - cfg.toValue) < 0.01
        value.__set(resting ? cfg.toValue : x)
        if (resting) finish(true)
        else raf = requestAnimationFrame(step)
      }
      raf = requestAnimationFrame(step)
    },
    stop: () => finish(false),
    reset() {
      finish(false)
      value.__set(from)
    },
  }
}

function decay(
  value: AnimatedValue,
  cfg: { velocity: number; deceleration?: number }
): CompositeAnimation {
  return timing(value, {
    toValue: value._value + cfg.velocity * 300,
    duration: 600,
    easing: Easing.out(Easing.quad),
  })
}

function sequence(list: CompositeAnimation[]): CompositeAnimation {
  let i = 0
  let active = false
  return {
    start(cb) {
      active = true
      i = 0
      const next = (r: EndResult) => {
        if (!r.finished || !active) {
          active = false
          cb?.({ finished: false })
          return
        }
        i++
        if (i >= list.length) {
          active = false
          cb?.({ finished: true })
          return
        }
        list[i].start(next)
      }
      if (!list.length) cb?.({ finished: true })
      else list[0].start(next)
    },
    stop() {
      active = false
      list[i]?.stop()
    },
    reset() {
      list.forEach((a) => a.reset())
      i = 0
    },
  }
}

function parallel(
  list: CompositeAnimation[],
  cfg: { stopTogether?: boolean } = {}
): CompositeAnimation {
  return {
    start(cb) {
      let left = list.length
      let ok = true
      if (!left) cb?.({ finished: true })
      list.forEach((a) =>
        a.start((r) => {
          if (!r.finished) {
            ok = false
            if (cfg.stopTogether !== false) list.forEach((x) => x.stop())
          }
          if (--left === 0) cb?.({ finished: ok })
        })
      )
    },
    stop: () => list.forEach((a) => a.stop()),
    reset: () => list.forEach((a) => a.reset()),
  }
}

function stagger(time: number, list: CompositeAnimation[]): CompositeAnimation {
  return parallel(list.map((a, i) => sequence([delay(time * i), a])))
}

function delay(ms: number): CompositeAnimation {
  let timer: ReturnType<typeof setTimeout> | null = null
  let cbRef: EndCb
  return {
    start(cb) {
      cbRef = cb
      timer = setTimeout(() => {
        timer = null
        cb?.({ finished: true })
      }, ms)
    },
    stop() {
      if (timer) {
        clearTimeout(timer)
        timer = null
        cbRef?.({ finished: false })
      }
    },
    reset() {},
  }
}

function loop(
  anim: CompositeAnimation,
  cfg: { iterations?: number; resetBeforeIteration?: boolean } = {}
): CompositeAnimation {
  const iterations = cfg.iterations ?? -1
  let active = false
  let count = 0
  return {
    start(cb) {
      active = true
      count = 0
      const run = () => {
        if (!active) return
        if (iterations !== -1 && count >= iterations) {
          active = false
          cb?.({ finished: true })
          return
        }
        if (cfg.resetBeforeIteration !== false) anim.reset()
        count++
        anim.start((r) => {
          if (!r.finished) {
            active = false
            cb?.({ finished: false })
            return
          }
          run()
        })
      }
      run()
    },
    stop() {
      active = false
      anim.stop()
    },
    reset() {
      anim.reset()
    },
  }
}

/* ------------------------------------------------------------- Components */

/** Wraps a component so animated values in its style trigger re-renders. */
function createAnimatedComponent<P extends { style?: any }>(
  Component: React.ComponentType<P>
) {
  const Animated = forwardRef<any, P>(function AnimatedComponent(props, ref) {
    const [, force] = useReducer((n: number) => n + 1, 0)
    const nodes = animatedNodesIn(props.style)
    useEffect(() => {
      const subs = nodes.map((n) => n.__subscribe(force))
      return () => subs.forEach((u) => u())
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [nodes.length, ...nodes])
    return <Component {...(props as P)} ref={ref} />
  })
  return Animated
}

function add(a: AnimatedNode, b: AnimatedNode | number) {
  const node = new (class extends AnimatedNode {
    __getValue() {
      return Number(a.__getValue()) + (typeof b === 'number' ? b : Number(b.__getValue()))
    }
    __subscribe(cb: () => void) {
      const u1 = a.__subscribe(cb)
      const u2 = typeof b === 'number' ? () => {} : b.__subscribe(cb)
      return () => {
        u1()
        u2()
      }
    }
    interpolate(cfg: Interp) {
      return new AnimatedInterpolation(this, cfg)
    }
  })()
  return node
}

function multiply(a: AnimatedNode, b: AnimatedNode | number) {
  return new (class extends AnimatedNode {
    __getValue() {
      return Number(a.__getValue()) * (typeof b === 'number' ? b : Number(b.__getValue()))
    }
    __subscribe(cb: () => void) {
      const u1 = a.__subscribe(cb)
      const u2 = typeof b === 'number' ? () => {} : b.__subscribe(cb)
      return () => {
        u1()
        u2()
      }
    }
    interpolate(cfg: Interp) {
      return new AnimatedInterpolation(this, cfg)
    }
  })()
}

export const Animated = {
  Value: AnimatedValue,
  ValueXY: AnimatedValueXY,
  timing,
  spring,
  decay,
  sequence,
  parallel,
  stagger,
  delay,
  loop,
  add,
  multiply,
  event: (_mapping: any[], cfg?: { listener?: (e: any) => void }) => (e: any) =>
    cfg?.listener?.(e),
  createAnimatedComponent,
  View: createAnimatedComponent(View as any),
  Text: createAnimatedComponent(Text as any),
  Image: createAnimatedComponent(Image as any),
  ScrollView: createAnimatedComponent(ScrollView as any),
}

// Type namespace so `Animated.Value` also works as a type annotation.
// eslint-disable-next-line @typescript-eslint/no-namespace
export declare namespace Animated {
  type Value = AnimatedValue
  type AnimatedInterpolation<T = any> = AnimatedNode & { __t?: T }
  type CompositeAnimation = import('./animated').CompositeAnimation
}
