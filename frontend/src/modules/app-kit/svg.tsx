/**
 * SVG elements with the react-native-svg API (Svg, Path, Circle, LinearGradient…),
 * rendered as plain DOM SVG. Prop names are already the camelCase React DOM uses.
 */
import React, { forwardRef } from 'react'
import { toCss } from './rn/style'

type P = Record<string, any>

function clean({ accessibilityLabel, testID, ...rest }: P) {
  const out: P = rest
  if (accessibilityLabel) {
    out['aria-label'] = accessibilityLabel
    out.role = 'img'
  }
  if (testID) out['data-testid'] = testID
  return out
}

function make(tag: string) {
  const C = forwardRef<any, P>(function SvgEl({ style, ...props }, ref) {
    return React.createElement(tag, {
      ref,
      ...clean(props),
      style: style ? toCss(style) : undefined,
    })
  })
  C.displayName = tag
  return C
}

const Svg = forwardRef<SVGSVGElement, P>(function Svg(
  { style, width, height, children, ...props },
  ref
) {
  const css = toCss(style)
  return (
    <svg
      ref={ref}
      width={width ?? css.width}
      height={height ?? css.height}
      {...clean(props)}
      style={{ display: 'block', flexShrink: 0, overflow: 'visible', ...css }}
    >
      {children}
    </svg>
  )
})

/** react-native-svg's <Text> is SVG text. */
const SvgTextEl = make('text')

export default Svg
export { Svg }
export const Path = make('path')
export const Circle = make('circle')
export const Rect = make('rect')
export const Line = make('line')
export const Polyline = make('polyline')
export const Polygon = make('polygon')
export const Ellipse = make('ellipse')
export const G = make('g')
export const Defs = make('defs')
export const LinearGradient = make('linearGradient')
export const RadialGradient = make('radialGradient')
export const Stop = make('stop')
export const ClipPath = make('clipPath')
export const Mask = make('mask')
export const Pattern = make('pattern')
export const Use = make('use')
export const Symbol = make('symbol')
export const TSpan = make('tspan')
export const TextPath = make('textPath')
export const Image = make('image')
export const ForeignObject = make('foreignObject')
export { SvgTextEl as Text }
export type SvgProps = P
