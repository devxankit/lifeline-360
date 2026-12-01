/**
 * Turns the apps' style objects (the React Native style format the three
 * mobile apps are written in) into DOM inline styles, with the same layout
 * rules the phones use: numbers are pixels, `flex: 1` grows from zero, the most
 * specific padding/margin/border side wins regardless of key order, iOS-style
 * shadow props become box-shadow, and transform arrays become CSS transforms.
 */
import type { CSSProperties } from 'react'
import { AnimatedNode } from './animated-node'

export type AnyStyle = any

/** Flattens nested style arrays (falsy entries skipped) into one object. */
export function flatten(style: AnyStyle): Record<string, any> {
  if (!style) return {}
  if (Array.isArray(style)) {
    const out: Record<string, any> = {}
    for (const s of style) Object.assign(out, flatten(s))
    return out
  }
  if (typeof style === 'object') return style
  return {}
}

const val = (v: any) => (v instanceof AnimatedNode ? v.__getValue() : v)
const px = (v: any) => {
  v = val(v)
  return typeof v === 'number' ? `${v}px` : v
}

function hexToRgba(color: string, opacity: number) {
  if (typeof color !== 'string') return `rgba(0,0,0,${opacity})`
  const c = color.trim()
  if (c.startsWith('#')) {
    let h = c.slice(1)
    if (h.length === 3 || h.length === 4)
      h = h
        .split('')
        .map((x) => x + x)
        .join('')
    const r = parseInt(h.slice(0, 2), 16)
    const g = parseInt(h.slice(2, 4), 16)
    const b = parseInt(h.slice(4, 6), 16)
    const a = h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1
    return `rgba(${r},${g},${b},${a * opacity})`
  }
  const m = /^rgba?\(([^)]+)\)$/.exec(c)
  if (m) {
    const [r, g, b, a = '1'] = m[1].split(',').map((x) => x.trim())
    return `rgba(${r},${g},${b},${parseFloat(a) * opacity})`
  }
  return c
}

function transformToCss(t: any): string | undefined {
  t = val(t)
  if (!t) return undefined
  if (typeof t === 'string') return t
  if (!Array.isArray(t)) return undefined
  return t
    .map((entry: Record<string, any>) => {
      const key = Object.keys(entry)[0]
      const v = val(entry[key])
      switch (key) {
        case 'translateX':
        case 'translateY':
        case 'perspective':
          return `${key}(${typeof v === 'number' ? `${v}px` : v})`
        case 'scale':
        case 'scaleX':
        case 'scaleY':
          return `${key}(${v})`
        case 'rotate':
        case 'rotateX':
        case 'rotateY':
        case 'rotateZ':
        case 'skewX':
        case 'skewY':
          return `${key}(${typeof v === 'number' ? `${v}rad` : v})`
        case 'matrix':
          return `matrix(${v.join(',')})`
        default:
          return ''
      }
    })
    .join(' ')
}

const FONT_FALLBACK = ", system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"

const SIDES = ['Top', 'Right', 'Bottom', 'Left'] as const

/** Resolves one side of padding/margin with React Native's precedence. */
function side(
  s: Record<string, any>,
  prop: 'padding' | 'margin',
  which: (typeof SIDES)[number]
) {
  const axis = which === 'Top' || which === 'Bottom' ? 'Vertical' : 'Horizontal'
  const logical = which === 'Left' ? 'Start' : which === 'Right' ? 'End' : null
  return (
    s[`${prop}${which}`] ??
    (logical ? s[`${prop}${logical}`] : undefined) ??
    s[`${prop}${axis}`] ??
    s[prop]
  )
}

const DROP = new Set([
  'includeFontPadding',
  'textAlignVertical',
  'writingDirection',
  'tintColor',
  'overlayColor',
  'resizeMode',
  'objectFit',
  'elevation',
  'shadowColor',
  'shadowOffset',
  'shadowOpacity',
  'shadowRadius',
  'textShadowColor',
  'textShadowOffset',
  'textShadowRadius',
  'flex',
  'flexGrow',
  'flexShrink',
  'flexBasis',
  'transform',
  'pointerEvents',
  'borderCurve',
])

const PX_KEYS = new Set([
  'width',
  'height',
  'minWidth',
  'maxWidth',
  'minHeight',
  'maxHeight',
  'top',
  'left',
  'right',
  'bottom',
  'gap',
  'rowGap',
  'columnGap',
  'fontSize',
  'lineHeight',
  'letterSpacing',
  'borderRadius',
  'borderTopLeftRadius',
  'borderTopRightRadius',
  'borderBottomLeftRadius',
  'borderBottomRightRadius',
  'outlineWidth',
  'outlineOffset',
])

/** React Native style object → CSSProperties. */
export function toCss(input: AnyStyle): CSSProperties {
  const s = flatten(input)
  const css: Record<string, any> = {}

  for (const key in s) {
    if (DROP.has(key)) continue
    if (/^(padding|margin)/.test(key)) continue
    if (
      /^border(Top|Right|Bottom|Left|Start|End)?(Width|Color)$/.test(key) ||
      key === 'borderWidth' ||
      key === 'borderColor'
    )
      continue
    let v = val(s[key])
    if (v == null) continue
    if (key === 'fontFamily' && typeof v === 'string' && !v.includes(','))
      v = `'${v}'${FONT_FALLBACK}`
    else if (key === 'fontVariant' && Array.isArray(v)) v = v.join(' ')
    else if (key === 'overflow' && v === 'scroll') v = 'auto'
    else if (key === 'textAlign' && v === 'auto') continue
    else if (key === 'textDecorationLine') {
      css.textDecorationLine = v
      continue
    } else if (key === 'start') {
      css.left = px(v)
      continue
    } else if (key === 'end') {
      css.right = px(v)
      continue
    } else if (key === 'aspectRatio' && typeof v === 'string') {
      v = v.replace('/', ' / ')
    } else if (PX_KEYS.has(key)) v = px(v)
    css[key] = v
  }

  // Padding & margin: most specific side wins (paddingLeft > paddingHorizontal > padding).
  for (const prop of ['padding', 'margin'] as const) {
    for (const w of SIDES) {
      const v = side(s, prop, w)
      if (v != null) css[`${prop}${w}`] = px(v)
    }
  }

  // Borders: widths and colours per side.
  for (const w of SIDES) {
    const logical = w === 'Left' ? 'Start' : w === 'Right' ? 'End' : null
    const width =
      s[`border${w}Width`] ??
      (logical ? s[`border${logical}Width`] : undefined) ??
      s.borderWidth
    const color =
      s[`border${w}Color`] ??
      (logical ? s[`border${logical}Color`] : undefined) ??
      s.borderColor
    if (width != null) css[`border${w}Width`] = px(width)
    if (color != null) css[`border${w}Color`] = val(color)
  }

  // flex shorthand with React Native semantics.
  const flex = val(s.flex)
  let grow: any, shrink: any, basis: any
  if (typeof flex === 'number') {
    if (flex > 0) {
      grow = flex
      shrink = 1
      basis = '0%'
    } else if (flex === 0) {
      grow = 0
      shrink = 0
      basis = 'auto'
    } else {
      grow = 0
      shrink = -flex
      basis = 'auto'
    }
  }
  if (s.flexGrow != null) grow = val(s.flexGrow)
  if (s.flexShrink != null) shrink = val(s.flexShrink)
  if (s.flexBasis != null) basis = px(s.flexBasis)
  if (grow != null) css.flexGrow = grow
  if (shrink != null) css.flexShrink = shrink
  if (basis != null) css.flexBasis = basis

  // Shadows: iOS-style props (or Android elevation) → box-shadow, unless boxShadow is given.
  if (css.boxShadow == null) {
    if (s.shadowColor != null || s.shadowOpacity != null || s.shadowRadius != null) {
      const o = val(s.shadowOffset) || { width: 0, height: 0 }
      const opacity = val(s.shadowOpacity) ?? 1
      if (opacity > 0) {
        css.boxShadow = `${o.width || 0}px ${o.height || 0}px ${val(s.shadowRadius) ?? 0}px ${hexToRgba(val(s.shadowColor) ?? '#000', opacity)}`
      }
    } else if (typeof s.elevation === 'number' && s.elevation > 0) {
      const e = s.elevation
      css.boxShadow = `0px ${Math.round(e / 2)}px ${e * 1.5}px rgba(0,0,0,0.16)`
    }
  } else if (Array.isArray(css.boxShadow)) {
    css.boxShadow = css.boxShadow
      .map((b: any) =>
        typeof b === 'string'
          ? b
          : `${b.inset ? 'inset ' : ''}${b.offsetX || 0}px ${b.offsetY || 0}px ${b.blurRadius || 0}px ${b.spreadDistance || 0}px ${b.color || 'black'}`
      )
      .join(', ')
  }

  if (s.textShadowColor != null) {
    const o = val(s.textShadowOffset) || { width: 0, height: 0 }
    css.textShadow = `${o.width || 0}px ${o.height || 0}px ${val(s.textShadowRadius) ?? 0}px ${val(s.textShadowColor)}`
  }

  if (s.transform != null) {
    const t = transformToCss(s.transform)
    if (t) css.transform = t
  }

  if (s.pointerEvents != null) Object.assign(css, pointerEventsCss(s.pointerEvents))

  return css as CSSProperties
}

/** RN pointerEvents → CSS. 'box-none' lets touches pass through the box but not its children (class does the children part). */
export function pointerEventsCss(pe: any): CSSProperties {
  if (pe === 'none') return { pointerEvents: 'none' }
  if (pe === 'box-none') return { pointerEvents: 'none' }
  return {}
}

/** Collects every animated node in a style (including inside transforms), so Animated components can subscribe. */
export function animatedNodesIn(
  style: AnyStyle,
  out: AnimatedNode[] = []
): AnimatedNode[] {
  if (!style) return out
  if (style instanceof AnimatedNode) {
    out.push(style)
    return out
  }
  if (Array.isArray(style)) {
    for (const s of style) animatedNodesIn(s, out)
    return out
  }
  if (typeof style === 'object') for (const k in style) animatedNodesIn(style[k], out)
  return out
}
