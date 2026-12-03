import React, { useEffect, useMemo, useRef } from 'react';
import { Platform, StyleProp, View, ViewStyle } from '@/modules/app-kit/rn';
import MapView, { Circle, Marker, Polyline, PROVIDER_GOOGLE, type Region } from '@/modules/app-kit/native/maps';
import T from './T';
import { colors } from '../theme';

/**
 * Real Google map (Apple Maps on iOS) for bookings and live trips: pickup,
 * hospital, the ambulance with its heading, and the road route as a polyline.
 *
 * `pick` mode puts a fixed pin in the centre and reports the point under it
 * when the user stops dragging the map (choosing a pickup).
 */

export type LatLng = { lat: number; lng: number };

/** Google encoded polyline → points. */
export function decodePolyline(str?: string | null): LatLng[] {
  const pts: LatLng[] = [];
  let i = 0;
  let lat = 0;
  let lng = 0;
  while (str && i < str.length) {
    for (let axis = 0; axis < 2; axis++) {
      let shift = 0;
      let result = 0;
      let b: number;
      do {
        b = str.charCodeAt(i++) - 63;
        result |= (b & 0x1f) << shift;
        shift += 5;
      } while (b >= 0x20 && i < str.length);
      const d = result & 1 ? ~(result >> 1) : result >> 1;
      if (axis === 0) lat += d;
      else lng += d;
    }
    pts.push({ lat: lat / 1e5, lng: lng / 1e5 });
  }
  return pts;
}

const ok = (p?: LatLng | null): p is LatLng => !!p && Number.isFinite(p.lat) && Number.isFinite(p.lng);
const ll = (p: LatLng) => ({ latitude: p.lat, longitude: p.lng });
const BENGALURU: LatLng = { lat: 12.9716, lng: 77.5946 };

/** Night style matching the Driver app's navy UI. */
const DARK_STYLE = [
  { elementType: 'geometry', stylers: [{ color: '#14243a' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#8ea3bd' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#0b1b2b' }] },
  { featureType: 'poi', stylers: [{ visibility: 'off' }] },
  { featureType: 'transit', stylers: [{ visibility: 'off' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#24384f' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#33506e' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#0a1522' }] },
];

type Props = {
  style?: StyleProp<ViewStyle>;
  height?: number;
  pickup?: LatLng | null;
  destination?: LatLng | null;
  destinationLabel?: string;
  vehicle?: (LatLng & { heading?: number | null }) | null;
  /** Encoded polyline of the route to draw. */
  route?: string | null;
  routeColor?: string;
  /** Keep the camera on the vehicle (driver navigation view). */
  followVehicle?: boolean;
  /** Choose-a-point mode: centre pin, reports the point when the map settles. */
  pick?: boolean;
  onPick?: (p: LatLng) => void;
  /** Extra space kept clear around fitted content (e.g. a bottom sheet). */
  edgePadding?: { top: number; right: number; bottom: number; left: number };
  dark?: boolean;
  /** Include the destination when fitting the view (off while driving to the pickup). */
  fitDestination?: boolean;
  /** The person's own position (blue dot), e.g. a caretaker checking in. */
  me?: LatLng | null;
  /** Allowed area around a point (check-in radius), in metres. */
  geofence?: { center: LatLng; radius: number } | null;
};

export function LiveMap({
  style,
  height,
  pickup,
  destination,
  destinationLabel,
  vehicle,
  route,
  routeColor = colors.teal,
  followVehicle = false,
  pick = false,
  onPick,
  edgePadding = { top: 80, right: 60, bottom: 80, left: 60 },
  dark = false,
  fitDestination = true,
  me,
  geofence,
}: Props) {
  const map = useRef<MapView>(null);
  const path = useMemo(() => decodePolyline(route), [route]);
  const start = ok(pickup) ? pickup : ok(vehicle) ? vehicle : ok(destination) ? destination : BENGALURU;
  const initialRegion: Region = { ...ll(start), latitudeDelta: 0.02, longitudeDelta: 0.02 };

  // Fit everything in view when the route or the stops change (not on every vehicle move).
  const fitKey = pick ? '' : `${route ?? ''}|${pickup?.lat},${pickup?.lng}|${destination?.lat},${destination?.lng}|${ok(vehicle)}|${fitDestination}|${ok(me)}|${geofence?.radius ?? ''}`;
  useEffect(() => {
    if (pick || followVehicle) return;
    const pts = [pickup, fitDestination ? destination : null, vehicle, me, ...path.filter((_, i) => i % 8 === 0)].filter(ok);
    // Show the whole check-in circle: its north and south edges.
    if (geofence && ok(geofence.center)) {
      const dLat = geofence.radius / 111320;
      pts.push({ lat: geofence.center.lat + dLat, lng: geofence.center.lng }, { lat: geofence.center.lat - dLat, lng: geofence.center.lng });
    }
    if (pts.length > 1) map.current?.fitToCoordinates(pts.map(ll), { edgePadding, animated: true });
    else if (pts.length === 1) map.current?.animateToRegion({ ...ll(pts[0]), latitudeDelta: 0.015, longitudeDelta: 0.015 }, 400);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitKey]);

  // Driver view: keep the camera on the vehicle.
  useEffect(() => {
    if (followVehicle && ok(vehicle)) map.current?.animateCamera({ center: ll(vehicle), zoom: 16 }, { duration: 600 });
  }, [followVehicle, vehicle?.lat, vehicle?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  // Pick mode: move to the GPS fix when it arrives after the map opened.
  useEffect(() => {
    if (pick && ok(pickup)) map.current?.animateToRegion({ ...ll(pickup), latitudeDelta: 0.006, longitudeDelta: 0.006 }, 400);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pick, pickup?.lat, pickup?.lng]);

  return (
    <View style={[{ height, overflow: 'hidden', backgroundColor: dark ? '#14243a' : '#E8ECEA' }, style]}>
      <MapView
        ref={map}
        provider={Platform.OS === 'android' ? PROVIDER_GOOGLE : undefined}
        style={{ flex: 1 }}
        initialRegion={initialRegion}
        customMapStyle={dark ? DARK_STYLE : undefined}
        toolbarEnabled={false}
        showsCompass={false}
        showsMyLocationButton={false}
        rotateEnabled={false}
        pitchEnabled={false}
        onRegionChangeComplete={pick ? (r) => onPick?.({ lat: r.latitude, lng: r.longitude }) : undefined}
      >
        {path.length > 1 ? (
          <>
            <Polyline coordinates={path.map(ll)} strokeColor="rgba(28,35,64,0.25)" strokeWidth={9} />
            <Polyline coordinates={path.map(ll)} strokeColor={routeColor} strokeWidth={5} />
          </>
        ) : null}
        {!pick && ok(pickup) ? (
          <Marker coordinate={ll(pickup)} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false} title="Pickup">
            <PickupDot />
          </Marker>
        ) : null}
        {ok(destination) ? (
          <Marker coordinate={ll(destination)} anchor={{ x: 0.5, y: 1 }} tracksViewChanges={false} title={destinationLabel || 'Hospital'}>
            <HospitalPin label={destinationLabel} />
          </Marker>
        ) : null}
        {geofence && ok(geofence.center) ? (
          <Circle center={ll(geofence.center)} radius={geofence.radius} strokeColor="rgba(18,128,120,0.6)" fillColor="rgba(18,128,120,0.12)" strokeWidth={2} />
        ) : null}
        {ok(me) ? (
          <Marker coordinate={ll(me)} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false} title="You">
            <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: '#1A73E8', borderWidth: 3, borderColor: '#FFFFFF', boxShadow: '0px 1px 4px rgba(0,0,0,0.35)' }} />
          </Marker>
        ) : null}
        {ok(vehicle) ? (
          <Marker coordinate={ll(vehicle)} anchor={{ x: 0.5, y: 0.5 }} flat rotation={vehicle.heading ?? 0} tracksViewChanges={false} title="Ambulance">
            <AmbulanceIcon />
          </Marker>
        ) : null}
      </MapView>
      {pick ? (
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ alignItems: 'center', marginBottom: 34 }}>
            <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: colors.teal, borderWidth: 4, borderColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#FFFFFF' }} />
            </View>
            <View style={{ width: 3, height: 12, backgroundColor: colors.teal, borderRadius: 2 }} />
          </View>
        </View>
      ) : null}
    </View>
  );
}

function PickupDot() {
  return (
    <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: 'rgba(18,128,120,0.18)', alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: colors.teal, borderWidth: 3, borderColor: '#FFFFFF' }} />
    </View>
  );
}

function HospitalPin({ label }: { label?: string }) {
  return (
    <View style={{ alignItems: 'center' }}>
      {label ? (
        <View style={{ backgroundColor: '#1C2340', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3, marginBottom: 3, maxWidth: 160 }}>
          <T size={10} w="bold" color="#FFFFFF" numberOfLines={1}>{label}</T>
        </View>
      ) : null}
      <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: '#FFFFFF', borderWidth: 3, borderColor: '#1C2340', alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ position: 'absolute', width: 12, height: 3, backgroundColor: '#D13238', borderRadius: 1 }} />
        <View style={{ position: 'absolute', width: 3, height: 12, backgroundColor: '#D13238', borderRadius: 1 }} />
      </View>
    </View>
  );
}

/** Top-down ambulance pointing up (north) — the marker rotates it to the heading. */
function AmbulanceIcon() {
  return (
    <View style={{ width: 22, height: 36, borderRadius: 6, backgroundColor: '#FFFFFF', borderWidth: 2, borderColor: '#D13238', alignItems: 'center', boxShadow: '0px 2px 6px rgba(0,0,0,0.3)' }}>
      <View style={{ width: 14, height: 7, marginTop: 3, borderRadius: 2, backgroundColor: '#9CC9F0' }} />
      <View style={{ marginTop: 6, width: 10, height: 10, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ position: 'absolute', width: 10, height: 3, backgroundColor: '#D13238' }} />
        <View style={{ position: 'absolute', width: 3, height: 10, backgroundColor: '#D13238' }} />
      </View>
    </View>
  );
}
