/**
 * DOM building blocks with the same props and layout behaviour as the mobile
 * apps' components: View, Text, Pressable, ScrollView, FlatList, Image,
 * TextInput, Switch, ActivityIndicator, Modal and friends.
 */
import React, {
  createContext,
  forwardRef,
  useCallback,
  useContext,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { createPortal } from 'react-dom'
import { flatten, toCss } from './style'
import { usePortalTarget } from './frame-context'

type AnyProps = Record<string, any>

/* ------------------------------------------------------- shared helpers */

function a11y(p: AnyProps) {
  const out: AnyProps = {}
  const role = p.accessibilityRole ?? p.role
  if (role) {
    const map: Record<string, string> = {
      header: 'heading',
      text: '',
      none: '',
      imagebutton: 'button',
      adjustable: 'slider',
      togglebutton: 'button',
    }
    const r = role in map ? map[role] : role
    if (r) out.role = r
  }
  const label = p.accessibilityLabel ?? p['aria-label']
  if (label) out['aria-label'] = label
  const state = p.accessibilityState
  if (state) {
    if (state.disabled != null) out['aria-disabled'] = state.disabled
    if (state.selected != null)
      out[role === 'tab' ? 'aria-selected' : 'aria-pressed'] = state.selected
    if (state.checked != null) out['aria-checked'] = state.checked
    if (state.expanded != null) out['aria-expanded'] = state.expanded
    if (state.busy != null) out['aria-busy'] = state.busy
  }
  if (p.accessibilityHint) out['aria-description'] = p.accessibilityHint
  if (
    p.accessibilityElementsHidden ||
    p.importantForAccessibility === 'no-hide-descendants' ||
    p['aria-hidden']
  )
    out['aria-hidden'] = true
  if (p.accessibilityLiveRegion && p.accessibilityLiveRegion !== 'none')
    out['aria-live'] = p.accessibilityLiveRegion
  if (p.testID) out['data-testid'] = p.testID
  if (p.nativeID) out.id = p.nativeID
  return out
}

/** Pointer/mouse/keyboard handlers that pass straight through to the DOM node. */
function domHandlers(p: AnyProps) {
  const out: AnyProps = {}
  for (const k in p)
    if (/^on(Pointer|Mouse|Key|Wheel|Context|Drag|Drop|Focus|Blur|Touch)/.test(k))
      out[k] = p[k]
  return out
}

/** onLayout via ResizeObserver, reported like React Native's layout event. */
function useLayout(
  ref: React.RefObject<HTMLElement | null>,
  onLayout?: (e: any) => void
) {
  const cb = useRef(onLayout)
  cb.current = onLayout
  const has = Boolean(onLayout)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || !has) return
    let last = ''
    const report = () => {
      const width = el.offsetWidth
      const height = el.offsetHeight
      const key = `${el.offsetLeft},${el.offsetTop},${width},${height}`
      if (key === last) return
      last = key
      cb.current?.({
        nativeEvent: { layout: { x: el.offsetLeft, y: el.offsetTop, width, height } },
      })
    }
    report()
    const ro = new ResizeObserver(report)
    ro.observe(el)
    return () => ro.disconnect()
  }, [ref, has])
}

function mergeRefs<T>(...refs: any[]) {
  return (node: T) => {
    for (const r of refs) {
      if (!r) continue
      if (typeof r === 'function') r(node)
      else r.current = node
    }
  }
}

function pointerClass(pe: any) {
  return pe === 'box-none'
    ? ' rn-pe-box-none'
    : pe === 'box-only'
      ? ' rn-pe-box-only'
      : ''
}

/* ------------------------------------------------------------------ View */

export const View = forwardRef<HTMLDivElement, AnyProps>(function View(props, ref) {
  const { style, children, onLayout, pointerEvents, __touchAction, className } = props
  const local = useRef<HTMLDivElement>(null)
  useLayout(local, onLayout)
  const flat = flatten(style)
  const css = toCss(flat)
  if (pointerEvents === 'none') css.pointerEvents = 'none'
  else if (pointerEvents === 'box-none' || flat.pointerEvents === 'box-none')
    css.pointerEvents = 'none'
  if (__touchAction) css.touchAction = __touchAction
  return (
    <div
      ref={mergeRefs(ref, local)}
      className={`rn-view${pointerClass(pointerEvents ?? flat.pointerEvents)}${className ? ` ${className}` : ''}`}
      style={css}
      {...a11y(props)}
      {...domHandlers(props)}
    >
      {children}
    </div>
  )
})

export const SafeAreaView = View
export const KeyboardAvoidingView = forwardRef<HTMLDivElement, AnyProps>(
  function KeyboardAvoidingView(
    { behavior: _b, keyboardVerticalOffset: _k, contentContainerStyle: _c, ...rest },
    ref
  ) {
    return <View ref={ref} {...rest} />
  }
)

/* ------------------------------------------------------------------ Text */

const TextAncestor = createContext(false)

export const Text = forwardRef<HTMLElement, AnyProps>(function Text(props, ref) {
  const {
    style,
    children,
    numberOfLines,
    onPress,
    onLongPress,
    selectable,
    onLayout,
    disabled,
  } = props
  const nested = useContext(TextAncestor)
  const local = useRef<HTMLElement>(null)
  useLayout(local, onLayout)
  const css = toCss(style)
  if (numberOfLines && numberOfLines > 0) {
    css.display = '-webkit-box'
    ;(css as any).WebkitBoxOrient = 'vertical'
    ;(css as any).WebkitLineClamp = numberOfLines
    css.overflow = 'hidden'
    if (numberOfLines === 1) css.wordBreak = 'break-all'
  }
  if (selectable) css.userSelect = 'text'
  const press = onPress
    ? {
        role: 'button',
        tabIndex: 0,
        onClick: (e: React.MouseEvent) => {
          e.stopPropagation()
          if (!disabled) onPress(e)
        },
        onKeyDown: (e: React.KeyboardEvent) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            if (!disabled) onPress(e)
          }
        },
        onContextMenu: onLongPress
          ? (e: React.MouseEvent) => {
              e.preventDefault()
              onLongPress(e)
            }
          : undefined,
      }
    : {}
  if (onPress) css.cursor = 'pointer'
  const Tag: any = nested ? 'span' : 'div'
  return (
    <TextAncestor.Provider value={true}>
      <Tag
        ref={mergeRefs(ref, local)}
        dir="auto"
        className={nested ? 'rn-text-nested' : 'rn-text'}
        style={css}
        {...a11y(props)}
        {...press}
      >
        {children}
      </Tag>
    </TextAncestor.Provider>
  )
})

/* ------------------------------------------------------------- Pressable */

type PressState = { pressed: boolean; hovered?: boolean }

export const Pressable = forwardRef<HTMLDivElement, AnyProps>(
  function Pressable(props, ref) {
    const {
      style,
      children,
      onPress,
      onPressIn,
      onPressOut,
      onLongPress,
      delayLongPress = 500,
      disabled,
      onLayout,
      pointerEvents,
    } = props
    const [pressed, setPressed] = useState(false)
    const [hovered, setHovered] = useState(false)
    const longTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
    const longFired = useRef(false)
    const local = useRef<HTMLDivElement>(null)
    useLayout(local, onLayout)

    const state: PressState = { pressed, hovered }
    const resolved = typeof style === 'function' ? style(state) : style
    const flat = flatten(resolved)
    const css = toCss(flat)
    if (!disabled && (onPress || onLongPress)) css.cursor = 'pointer'
    if (pointerEvents === 'none') css.pointerEvents = 'none'

    const clearLong = () => {
      if (longTimer.current) clearTimeout(longTimer.current)
      longTimer.current = null
    }
    const end = (e: any) => {
      clearLong()
      if (pressed) {
        setPressed(false)
        onPressOut?.(e)
      }
    }

    return (
      <div
        ref={mergeRefs(ref, local)}
        className={`rn-view rn-pressable${pointerClass(pointerEvents ?? flat.pointerEvents)}`}
        style={css}
        tabIndex={disabled ? -1 : 0}
        role={props.accessibilityRole === 'none' ? undefined : 'button'}
        aria-disabled={disabled || undefined}
        {...a11y(props)}
        onPointerDown={(e) => {
          if (disabled || (e.pointerType === 'mouse' && e.button !== 0)) return
          setPressed(true)
          longFired.current = false
          onPressIn?.(e)
          if (onLongPress) {
            longTimer.current = setTimeout(() => {
              longFired.current = true
              onLongPress(e)
            }, delayLongPress)
          }
        }}
        onPointerUp={end}
        onPointerCancel={end}
        onPointerLeave={(e) => {
          setHovered(false)
          end(e)
        }}
        onPointerEnter={() => setHovered(true)}
        onClick={(e) => {
          // Only the innermost pressable handles a press, like on the phone.
          e.stopPropagation()
          // A mouse/touch press shouldn't leave the keyboard focus ring behind
          // (keyboard presses arrive via onKeyDown and keep focus).
          if (e.detail > 0 && document.activeElement === e.currentTarget)
            e.currentTarget.blur()
          if (disabled) return
          if (longFired.current) {
            longFired.current = false
            return
          }
          onPress?.(e)
        }}
        onKeyDown={(e) => {
          if (disabled) return
          if ((e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget) {
            e.preventDefault()
            onPress?.(e)
          }
        }}
      >
        {typeof children === 'function' ? children(state) : children}
      </div>
    )
  }
)

function makeTouchable(activeOpacity: number) {
  return forwardRef<HTMLDivElement, AnyProps>(function Touchable(
    { style, activeOpacity: ao, ...rest },
    ref
  ) {
    const op = ao ?? activeOpacity
    return (
      <Pressable
        ref={ref}
        {...rest}
        style={({ pressed }: PressState) => [
          style,
          pressed && op < 1 ? { opacity: op } : null,
        ]}
      />
    )
  })
}
export const TouchableOpacity = makeTouchable(0.2)
export const TouchableHighlight = makeTouchable(0.85)
export const TouchableWithoutFeedback = makeTouchable(1)

/* ------------------------------------------------------------ ScrollView */

function scrollEvent(el: HTMLElement) {
  return {
    nativeEvent: {
      contentOffset: { x: el.scrollLeft, y: el.scrollTop },
      contentSize: { width: el.scrollWidth, height: el.scrollHeight },
      layoutMeasurement: { width: el.clientWidth, height: el.clientHeight },
    },
    currentTarget: el,
    target: el,
  }
}

export type ScrollViewHandle = {
  scrollTo: (
    o?: { x?: number; y?: number; animated?: boolean } | number,
    x?: number,
    animated?: boolean
  ) => void
  scrollToEnd: (o?: { animated?: boolean }) => void
  getScrollableNode: () => HTMLElement | null
  getInnerViewNode: () => HTMLElement | null
  flashScrollIndicators: () => void
  scrollToOffset: (o: { offset: number; animated?: boolean }) => void
  scrollToIndex: (o: { index: number; animated?: boolean }) => void
}

export const ScrollView = forwardRef<ScrollViewHandle, AnyProps>(
  function ScrollView(props, ref) {
    const {
      horizontal,
      style,
      contentContainerStyle,
      children,
      onScroll,
      onMomentumScrollEnd,
      onScrollEndDrag,
      onScrollBeginDrag,
      showsHorizontalScrollIndicator,
      showsVerticalScrollIndicator,
      snapToInterval,
      pagingEnabled,
      scrollEnabled = true,
      stickyHeaderIndices,
      onLayout,
      onContentSizeChange,
    } = props
    const outer = useRef<HTMLDivElement>(null)
    const inner = useRef<HTMLDivElement>(null)
    const endTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
    const dragging = useRef(false)
    useLayout(outer, onLayout)

    useImperativeHandle(ref, () => ({
      scrollTo(o?: any, x?: number, animated?: boolean) {
        const el = outer.current
        if (!el) return
        const opts = typeof o === 'number' ? { y: o, x, animated } : o || {}
        el.scrollTo({
          left: opts.x ?? el.scrollLeft,
          top: opts.y ?? el.scrollTop,
          behavior: opts.animated === false ? 'auto' : 'smooth',
        })
      },
      scrollToEnd(o?: { animated?: boolean }) {
        const el = outer.current
        if (!el) return
        el.scrollTo({
          left: horizontal ? el.scrollWidth : el.scrollLeft,
          top: horizontal ? el.scrollTop : el.scrollHeight,
          behavior: o?.animated === false ? 'auto' : 'smooth',
        })
      },
      scrollToOffset({ offset, animated }: { offset: number; animated?: boolean }) {
        const el = outer.current
        if (!el) return
        el.scrollTo({
          [horizontal ? 'left' : 'top']: offset,
          behavior: animated === false ? 'auto' : 'smooth',
        } as ScrollToOptions)
      },
      scrollToIndex({ index, animated }: { index: number; animated?: boolean }) {
        const child = inner.current?.children[index] as HTMLElement | undefined
        child?.scrollIntoView({
          behavior: animated === false ? 'auto' : 'smooth',
          block: 'nearest',
          inline: 'start',
        })
      },
      getScrollableNode: () => outer.current,
      getInnerViewNode: () => inner.current,
      flashScrollIndicators: () => {},
    }))

    const sizeCb = useRef(onContentSizeChange)
    sizeCb.current = onContentSizeChange
    const hasSize = Boolean(onContentSizeChange)
    useLayoutEffect(() => {
      const el = inner.current
      if (!el || !hasSize) return
      const ro = new ResizeObserver(() =>
        sizeCb.current?.(el.offsetWidth, el.offsetHeight)
      )
      ro.observe(el)
      return () => ro.disconnect()
    }, [hasSize])

    const handleScroll = useCallback(() => {
      const el = outer.current
      if (!el) return
      onScroll?.(scrollEvent(el))
      if (onMomentumScrollEnd || onScrollEndDrag) {
        if (endTimer.current) clearTimeout(endTimer.current)
        endTimer.current = setTimeout(() => {
          if (!outer.current) return
          onScrollEndDrag?.(scrollEvent(outer.current))
          onMomentumScrollEnd?.(scrollEvent(outer.current))
        }, 140)
      }
    }, [onScroll, onMomentumScrollEnd, onScrollEndDrag])

    useEffect(
      () => () => {
        if (endTimer.current) clearTimeout(endTimer.current)
      },
      []
    )

    const outerCss = toCss(style)
    const contentFlat = flatten(contentContainerStyle)
    const innerCss = toCss(contentFlat)
    const snap = snapToInterval || pagingEnabled
    if (snap) {
      outerCss.scrollSnapType = horizontal ? 'x mandatory' : 'y mandatory'
      const padStart = horizontal
        ? (contentFlat.paddingLeft ??
          contentFlat.paddingHorizontal ??
          contentFlat.padding)
        : (contentFlat.paddingTop ?? contentFlat.paddingVertical ?? contentFlat.padding)
      if (padStart)
        (outerCss as any)[horizontal ? 'scrollPaddingLeft' : 'scrollPaddingTop'] =
          `${padStart}px`
    }
    if (!scrollEnabled) outerCss.overflow = 'hidden'

    const hideBar = horizontal
      ? showsHorizontalScrollIndicator === false
      : showsVerticalScrollIndicator === false
    let kids = children
    if (stickyHeaderIndices?.length) {
      kids = React.Children.toArray(children).map((child, i) =>
        stickyHeaderIndices.includes(i) ? (
          <div key={`sticky-${i}`} className="rn-sticky">
            {child}
          </div>
        ) : (
          child
        )
      )
    }

    return (
      <div
        ref={outer}
        className={`rn-view rn-scroll${horizontal ? ' rn-scroll-h' : ''}${hideBar ? ' rn-noscrollbar' : ''}${snap ? ' rn-snap' : ''}`}
        style={outerCss}
        onScroll={handleScroll}
        onPointerDown={() => {
          if (!dragging.current) {
            dragging.current = true
            onScrollBeginDrag?.(outer.current ? scrollEvent(outer.current) : undefined)
          }
        }}
        onPointerUp={() => {
          dragging.current = false
        }}
        {...a11y(props)}
      >
        <div
          ref={inner}
          className={`rn-view rn-scroll-content${horizontal ? ' rn-scroll-content-h' : ''}`}
          style={innerCss}
        >
          {kids}
        </div>
        {props.refreshControl ?? null}
      </div>
    )
  }
)

/* -------------------------------------------------------------- FlatList */

function renderSlot(C: any) {
  if (!C) return null
  if (React.isValidElement(C)) return C
  if (typeof C === 'function') return <C />
  return null
}

export const FlatList = forwardRef<ScrollViewHandle, AnyProps>(
  function FlatList(props, ref) {
    const {
      data,
      renderItem,
      keyExtractor,
      ListHeaderComponent,
      ListFooterComponent,
      ListEmptyComponent,
      ItemSeparatorComponent,
      numColumns = 1,
      columnWrapperStyle,
      horizontal,
      ListHeaderComponentStyle,
      ListFooterComponentStyle,
      ...rest
    } = props
    const items: any[] = data ? Array.from(data) : []
    const keyOf = (item: any, i: number) =>
      keyExtractor ? keyExtractor(item, i) : (item?.key ?? item?.id ?? String(i))
    const sep = (i: number) =>
      ItemSeparatorComponent && i < items.length - 1 ? (
        <React.Fragment key={`sep-${i}`}>
          {renderSlot(ItemSeparatorComponent)}
        </React.Fragment>
      ) : null

    let body: React.ReactNode
    if (numColumns > 1) {
      const rows: any[][] = []
      for (let i = 0; i < items.length; i += numColumns)
        rows.push(items.slice(i, i + numColumns))
      body = rows.map((row, r) => (
        <View key={`row-${r}`} style={[{ flexDirection: 'row' }, columnWrapperStyle]}>
          {row.map((item, c) => {
            const index = r * numColumns + c
            return (
              <React.Fragment key={keyOf(item, index)}>
                {renderItem({ item, index, separators: {} })}
              </React.Fragment>
            )
          })}
        </View>
      ))
    } else {
      body = items.map((item, index) => (
        <React.Fragment key={keyOf(item, index)}>
          {renderItem({ item, index, separators: {} })}
          {sep(index)}
        </React.Fragment>
      ))
    }

    return (
      <ScrollView ref={ref} horizontal={horizontal} {...rest}>
        {ListHeaderComponent ? (
          <View style={ListHeaderComponentStyle}>{renderSlot(ListHeaderComponent)}</View>
        ) : null}
        {items.length ? body : renderSlot(ListEmptyComponent)}
        {ListFooterComponent ? (
          <View style={ListFooterComponentStyle}>{renderSlot(ListFooterComponent)}</View>
        ) : null}
      </ScrollView>
    )
  }
)

export const SectionList = forwardRef<ScrollViewHandle, AnyProps>(
  function SectionList(props, ref) {
    const {
      sections = [],
      renderItem,
      renderSectionHeader,
      renderSectionFooter,
      keyExtractor,
      ListHeaderComponent,
      ListFooterComponent,
      ListEmptyComponent,
      ...rest
    } = props
    return (
      <ScrollView ref={ref} {...rest}>
        {renderSlot(ListHeaderComponent)}
        {sections.length
          ? sections.map((section: any, s: number) => (
              <React.Fragment key={section.key ?? s}>
                {renderSectionHeader?.({ section })}
                {section.data.map((item: any, index: number) => (
                  <React.Fragment
                    key={keyExtractor ? keyExtractor(item, index) : (item?.id ?? index)}
                  >
                    {(section.renderItem ?? renderItem)({ item, index, section })}
                  </React.Fragment>
                ))}
                {renderSectionFooter?.({ section })}
              </React.Fragment>
            ))
          : renderSlot(ListEmptyComponent)}
        {renderSlot(ListFooterComponent)}
      </ScrollView>
    )
  }
)

/* ----------------------------------------------------------------- Image */

export function resolveSource(source: any): string | undefined {
  if (!source) return undefined
  if (typeof source === 'string') return source
  if (Array.isArray(source)) return resolveSource(source[0])
  if (typeof source === 'object') return source.uri ?? source.default
  return undefined
}

export const Image = forwardRef<HTMLImageElement, AnyProps>(function Image(props, ref) {
  const {
    source,
    style,
    resizeMode,
    blurRadius,
    onLoad,
    onError,
    onLoadEnd,
    defaultSource,
    alt,
    onLayout,
  } = props
  const local = useRef<HTMLImageElement>(null)
  useLayout(local as any, onLayout)
  const src = resolveSource(source) ?? resolveSource(defaultSource)
  const flat = flatten(style)
  const css = toCss(flat)
  const mode = resizeMode ?? flat.resizeMode ?? 'cover'
  css.objectFit =
    mode === 'stretch'
      ? 'fill'
      : mode === 'repeat'
        ? 'none'
        : mode === 'center'
          ? 'none'
          : mode
  if (blurRadius) css.filter = `blur(${blurRadius}px)`
  if (!src) return <div className="rn-view" style={css} />
  return (
    <img
      ref={mergeRefs(ref, local)}
      className="rn-image"
      src={src}
      alt={alt ?? props.accessibilityLabel ?? ''}
      draggable={false}
      style={css}
      onLoad={(e) => {
        onLoad?.({
          nativeEvent: {
            source: {
              width: e.currentTarget.naturalWidth,
              height: e.currentTarget.naturalHeight,
            },
          },
        })
        onLoadEnd?.()
      }}
      onError={() => {
        onError?.({ nativeEvent: { error: 'load failed' } })
        onLoadEnd?.()
      }}
    />
  )
})
;(Image as any).getSize = (
  uri: string,
  ok: (w: number, h: number) => void,
  fail?: (e: any) => void
) => {
  const img = new window.Image()
  img.onload = () => ok(img.naturalWidth, img.naturalHeight)
  img.onerror = (e) => fail?.(e)
  img.src = uri
}
;(Image as any).prefetch = (uri: string) =>
  new Promise((resolve) => {
    const img = new window.Image()
    img.onload = () => resolve(true)
    img.onerror = () => resolve(false)
    img.src = uri
  })

export const ImageBackground = forwardRef<HTMLDivElement, AnyProps>(
  function ImageBackground(
    { source, imageStyle, resizeMode, children, style, ...rest },
    ref
  ) {
    return (
      <View ref={ref} style={style} {...rest}>
        <Image
          source={source}
          resizeMode={resizeMode}
          style={[
            {
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              width: '100%',
              height: '100%',
            },
            imageStyle,
          ]}
        />
        {children}
      </View>
    )
  }
)

/* ------------------------------------------------------------- TextInput */

const INPUT_MODE: Record<string, string> = {
  numeric: 'numeric',
  'number-pad': 'numeric',
  'decimal-pad': 'decimal',
  'phone-pad': 'tel',
  'email-address': 'email',
  url: 'url',
  'web-search': 'search',
}

export const TextInput = forwardRef<any, AnyProps>(function TextInput(props, ref) {
  const {
    style,
    value,
    defaultValue,
    onChangeText,
    onChange,
    placeholder,
    placeholderTextColor,
    keyboardType,
    maxLength,
    secureTextEntry,
    multiline,
    numberOfLines,
    autoFocus,
    onFocus,
    onBlur,
    onSubmitEditing,
    onKeyPress,
    editable = true,
    autoCapitalize,
    autoCorrect,
    autoComplete,
    textContentType,
    selectTextOnFocus,
    selectionColor,
    cursorColor,
    returnKeyType,
    onLayout,
    inputMode,
    readOnly,
  } = props
  const el = useRef<HTMLInputElement | HTMLTextAreaElement>(null)
  useLayout(el as any, onLayout)
  useImperativeHandle(ref, () => {
    const node = el.current as any
    if (!node) return node
    node.clear = () => {
      onChangeText?.('')
    }
    node.isFocused = () => document.activeElement === node
    return node
  })
  const css = toCss(style) as any
  if (placeholderTextColor) css['--ph'] = placeholderTextColor
  if (selectionColor || cursorColor) css.caretColor = cursorColor ?? selectionColor

  const ac =
    autoComplete === 'sms-otp' ||
    textContentType === 'oneTimeCode' ||
    autoComplete === 'one-time-code'
      ? 'one-time-code'
      : autoComplete === 'tel' || textContentType === 'telephoneNumber'
        ? 'tel'
        : autoComplete === 'email' || textContentType === 'emailAddress'
          ? 'email'
          : autoComplete === 'name' || textContentType === 'name'
            ? 'name'
            : autoComplete === 'off'
              ? 'off'
              : autoComplete || undefined

  const shared: AnyProps = {
    ref: el,
    className: `rn-input${multiline ? ' rn-textarea' : ''}`,
    style: css,
    placeholder,
    maxLength,
    autoFocus,
    readOnly: readOnly ?? !editable,
    inputMode: inputMode ?? INPUT_MODE[keyboardType] ?? undefined,
    autoCapitalize: autoCapitalize === 'none' ? 'off' : autoCapitalize,
    autoCorrect: autoCorrect === false ? 'off' : undefined,
    spellCheck: autoCorrect === false ? false : undefined,
    autoComplete: ac,
    enterKeyHint:
      returnKeyType === 'done'
        ? 'done'
        : returnKeyType === 'next'
          ? 'next'
          : returnKeyType === 'search'
            ? 'search'
            : returnKeyType === 'send'
              ? 'send'
              : undefined,
    'aria-label': props.accessibilityLabel ?? placeholder,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      onChange?.({ nativeEvent: { text: e.target.value }, target: e.target })
      onChangeText?.(e.target.value)
    },
    onFocus: (e: any) => {
      if (selectTextOnFocus) e.target.select()
      onFocus?.(e)
    },
    onBlur: (e: any) => onBlur?.(e),
    onKeyDown: (e: React.KeyboardEvent) => {
      onKeyPress?.({
        nativeEvent: { key: e.key },
        preventDefault: () => e.preventDefault(),
      })
      if (e.key === 'Enter' && !multiline)
        onSubmitEditing?.({ nativeEvent: { text: (e.target as HTMLInputElement).value } })
    },
  }
  if (value !== undefined) shared.value = value ?? ''
  else if (defaultValue !== undefined) shared.defaultValue = defaultValue

  if (multiline) return <textarea {...shared} rows={numberOfLines ?? 2} />
  return <input {...shared} type={secureTextEntry ? 'password' : 'text'} />
})

/* ---------------------------------------------------------------- Switch */

export function Switch({
  value,
  onValueChange,
  disabled,
  trackColor,
  thumbColor,
  ios_backgroundColor,
  accessibilityLabel,
  style,
}: AnyProps) {
  const on = Boolean(value)
  const track = on
    ? (trackColor?.true ?? '#81b0ff')
    : (trackColor?.false ?? ios_backgroundColor ?? '#C9CECC')
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={accessibilityLabel}
      disabled={disabled}
      className="rn-switch"
      onClick={(e) => {
        e.stopPropagation()
        onValueChange?.(!on)
      }}
      style={{ ...toCss(style), background: track, opacity: disabled ? 0.5 : 1 }}
    >
      <span
        className="rn-switch-thumb"
        style={{
          background: thumbColor ?? '#fff',
          transform: on ? 'translateX(20px)' : 'translateX(0)',
        }}
      />
    </button>
  )
}

/* ----------------------------------------------------- ActivityIndicator */

export function ActivityIndicator({
  size = 'small',
  color = '#999',
  style,
  animating = true,
}: AnyProps) {
  if (!animating) return null
  const d = typeof size === 'number' ? size : size === 'large' ? 36 : 20
  return (
    <div
      className="rn-view"
      style={{ alignItems: 'center', justifyContent: 'center', ...toCss(style) }}
      role="progressbar"
      aria-label="Loading"
    >
      <span
        className="rn-spinner"
        style={{
          width: d,
          height: d,
          borderColor: color,
          borderTopColor: 'transparent',
          borderWidth: Math.max(2, Math.round(d / 9)),
        }}
      />
    </div>
  )
}

/* ----------------------------------------------------------------- Modal */

export function Modal({
  visible = true,
  transparent,
  animationType = 'none',
  onRequestClose,
  onShow,
  children,
}: AnyProps) {
  const target = usePortalTarget()
  const [mounted, setMounted] = useState(visible)
  const [closing, setClosing] = useState(false)

  useEffect(() => {
    if (visible) {
      setMounted(true)
      setClosing(false)
      onShow?.()
    } else if (mounted) {
      if (animationType === 'none') setMounted(false)
      else {
        setClosing(true)
        const t = setTimeout(() => {
          setMounted(false)
          setClosing(false)
        }, 220)
        return () => clearTimeout(t)
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible])

  useEffect(() => {
    if (!visible || !onRequestClose) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onRequestClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [visible, onRequestClose])

  if (!mounted) return null
  const node = (
    <div
      className={`rn-modal rn-modal-${animationType}${closing ? ' rn-modal-closing' : ''}`}
      style={{ background: transparent ? 'transparent' : '#fff' }}
      role="dialog"
      aria-modal="true"
    >
      {children}
    </div>
  )
  return target ? createPortal(node, target) : node
}

/* ------------------------------------------------------- Inert stand-ins */

export function StatusBar(_props: AnyProps) {
  return null
}
StatusBar.setBarStyle = (_style: string, _animated?: boolean) => {}
StatusBar.setBackgroundColor = (_c: string) => {}
StatusBar.setHidden = (_h: boolean) => {}
StatusBar.setTranslucent = (_t: boolean) => {}
StatusBar.currentHeight = 0

/** Pull-to-refresh has no web equivalent here; screens refresh on focus instead. */
export function RefreshControl(_props: AnyProps) {
  return null
}
