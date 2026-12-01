/**
 * The Lifeline 360 web app kit: the building blocks the User, Driver and
 * Partner web apps are written with. Same component names and props as the
 * mobile apps, rendered as DOM elements.
 */
export {
  View,
  SafeAreaView,
  KeyboardAvoidingView,
  Text,
  Pressable,
  TouchableOpacity,
  TouchableHighlight,
  TouchableWithoutFeedback,
  ScrollView,
  FlatList,
  SectionList,
  Image,
  ImageBackground,
  TextInput,
  Switch,
  ActivityIndicator,
  Modal,
  StatusBar,
  RefreshControl,
} from './primitives'
export { Animated, Easing } from './animated'
export {
  Alert,
  Platform,
  Linking,
  Dimensions,
  useWindowDimensions,
  PixelRatio,
  Vibration,
  AppState,
  Keyboard,
  BackHandler,
  Share,
  PermissionsAndroid,
  PanResponder,
  StyleSheet,
  I18nManager,
  LayoutAnimation,
  UIManager,
  InteractionManager,
  useColorScheme,
  Appearance,
  DevSettings,
  NativeModules,
} from './apis'

/* Types the screens annotate with. Styles are plain objects here. */
export type ViewStyle = Record<string, any>
export type TextStyle = Record<string, any>
export type ImageStyle = Record<string, any>
export type StyleProp<T = any> = T | StyleProp<T>[] | null | undefined | false
export type ColorValue = string
export type DimensionValue = number | string
export type ImageSourcePropType = any
export type ImageURISource = { uri?: string }
export type ViewProps = Record<string, any>
export type TextProps = Record<string, any>
export type TextInputProps = Record<string, any>
export type ImageProps = Record<string, any>
export type PressableProps = Record<string, any>
export type ScrollViewProps = Record<string, any>
export type FlatListProps<_T = any> = Record<string, any>
export type ListRenderItem<T> = (info: {
  item: T
  index: number
  separators?: any
}) => any
export type ListRenderItemInfo<T> = { item: T; index: number; separators?: any }
export type LayoutChangeEvent = {
  nativeEvent: { layout: { x: number; y: number; width: number; height: number } }
}
export type GestureResponderEvent = any
export type NativeSyntheticEvent<T> = { nativeEvent: T }
export type NativeScrollEvent = {
  contentOffset: { x: number; y: number }
  contentSize: { width: number; height: number }
  layoutMeasurement: { width: number; height: number }
}
export type TextInputKeyPressEventData = { key: string }
export type AppStateStatus = 'active' | 'background' | 'inactive'
export type KeyboardTypeOptions = string
export type ScrollView = any
export type TextInput = any
export type FlatList<_T = any> = any
export type View = any
