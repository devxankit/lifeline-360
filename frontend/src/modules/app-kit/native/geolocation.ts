/** @react-native-community/geolocation API over the browser's navigator.geolocation (needs HTTPS outside localhost). */
type Success = (pos: GeolocationPosition | any) => void
type Failure = (err: {
  code: number
  message: string
  PERMISSION_DENIED: number
  POSITION_UNAVAILABLE: number
  TIMEOUT: number
}) => void

const unsupported: Failure = () => {}

function wrapError(fail?: Failure) {
  return (e: GeolocationPositionError) =>
    fail?.({
      code: e.code,
      message: e.message,
      PERMISSION_DENIED: 1,
      POSITION_UNAVAILABLE: 2,
      TIMEOUT: 3,
    })
}

function noGeo(fail?: Failure) {
  ;(fail ?? unsupported)({
    code: 2,
    message: 'Location is not available in this browser.',
    PERMISSION_DENIED: 1,
    POSITION_UNAVAILABLE: 2,
    TIMEOUT: 3,
  })
}

const Geolocation = {
  setRNConfiguration(_cfg: any) {},
  requestAuthorization(success?: () => void, error?: Failure) {
    if (!navigator.geolocation) return noGeo(error)
    navigator.geolocation.getCurrentPosition(() => success?.(), wrapError(error), {
      timeout: 15000,
    })
  },
  getCurrentPosition(
    success: Success,
    error?: Failure,
    options?: PositionOptions & { distanceFilter?: number }
  ) {
    if (!navigator.geolocation) return noGeo(error)
    const { enableHighAccuracy, timeout, maximumAge } = options ?? {}
    navigator.geolocation.getCurrentPosition(success, wrapError(error), {
      enableHighAccuracy,
      timeout,
      maximumAge,
    })
  },
  watchPosition(
    success: Success,
    error?: Failure,
    options?: PositionOptions & { distanceFilter?: number; interval?: number }
  ): number {
    if (!navigator.geolocation) {
      noGeo(error)
      return -1
    }
    const { enableHighAccuracy, timeout, maximumAge } = options ?? {}
    return navigator.geolocation.watchPosition(success, wrapError(error), {
      enableHighAccuracy,
      timeout,
      maximumAge,
    })
  },
  clearWatch(id: number) {
    if (id >= 0) navigator.geolocation?.clearWatch(id)
  },
  stopObserving() {},
}

export default Geolocation
