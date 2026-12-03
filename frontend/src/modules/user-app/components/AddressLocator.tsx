import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, View } from '@/modules/app-kit/rn';
import { LocateFixed, MapPin, Search } from 'lucide-react';
import T from './T';
import { Field } from './ui';
import { LiveMap, type LatLng } from './LiveMap';
import { colors, radius } from '../theme';
import { mapsApi, newSessionToken, type Place, type Suggestion } from '../api/maps';
import { currentLocation } from '../api/ambulance';

/**
 * Puts an address on the map: Google address search, "use my current
 * location", and a pin the user can fine-tune by dragging the map.
 * `onPlace` fills the address fields; `onMove` only moves the point.
 */
export function AddressLocator({
  location,
  onPlace,
  onMove,
}: {
  location?: LatLng | null;
  onPlace: (p: Place) => void;
  onMove: (p: LatLng) => void;
}) {
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [busy, setBusy] = useState<'search' | 'gps' | null>(null);
  const [note, setNote] = useState<string | null>(null);
  /** Where the map should centre (a chosen place); the pin itself follows the map. */
  const [center, setCenter] = useState<LatLng | null>(location ?? null);
  const session = useRef(newSessionToken());
  const settled = useRef(0);
  const picked = useRef(false); // the query was just set from a pick: don't search it again

  // Suggestions while typing (debounced; one billed session until a place is picked).
  useEffect(() => {
    const q = query.trim();
    if (picked.current) {
      picked.current = false;
      return;
    }
    if (q.length < 3) {
      setSuggestions([]);
      return;
    }
    const t = setTimeout(() => {
      setBusy('search');
      mapsApi
        .autocomplete(q, session.current, location ?? undefined)
        .then(setSuggestions)
        .catch(() => setSuggestions([]))
        .finally(() => setBusy(null));
    }, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  const use = (p: Place | null, failed: string) => {
    if (!p) {
      setNote(failed);
      return;
    }
    setNote(null);
    setCenter(p.location);
    onPlace(p);
  };

  const pick = async (s: Suggestion) => {
    setSuggestions([]);
    picked.current = true;
    setQuery(s.main);
    setBusy('search');
    const p = await mapsApi.place(s.placeId, session.current).catch(() => null);
    session.current = newSessionToken();
    setBusy(null);
    use(p, 'Could not open that place. Try another, or fill the fields below.');
  };

  const useGps = async () => {
    setBusy('gps');
    const here = await currentLocation();
    const p = here ? await mapsApi.reverseGeocode(here).catch(() => null) : null;
    setBusy(null);
    if (here && !p) {
      // Located, but no street address: keep the point, the user types the rest.
      setCenter(here);
      onMove(here);
      setNote('Pin placed at your location — fill in the address below.');
      return;
    }
    use(p, here ? '' : 'Location is off. Allow location access, or search for your address.');
  };

  return (
    <View style={{ gap: 10 }}>
      <Field
        label="Find your address"
        value={query}
        onChangeText={setQuery}
        placeholder="Search building, street or area"
        left={<Search size={18} color={colors.muted} />}
        autoCorrect={false}
      />
      {suggestions.length ? (
        <View style={{ borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white, overflow: 'hidden' }}>
          {suggestions.slice(0, 5).map((s, i) => (
            <Pressable
              key={s.placeId}
              onPress={() => pick(s)}
              style={({ pressed }) => ({ flexDirection: 'row', gap: 10, padding: 12, borderTopWidth: i ? 1 : 0, borderTopColor: colors.line, backgroundColor: pressed ? colors.surface2 : colors.white })}
            >
              <MapPin size={16} color={colors.teal} style={{ marginTop: 2 }} />
              <View style={{ flex: 1 }}>
                <T w="semibold" size={14} numberOfLines={1}>{s.main}</T>
                {s.secondary ? <T size={12} color={colors.muted} numberOfLines={1}>{s.secondary}</T> : null}
              </View>
            </Pressable>
          ))}
        </View>
      ) : null}
      <Pressable onPress={useGps} disabled={busy === 'gps'} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 }}>
        {busy === 'gps' ? <ActivityIndicator size="small" color={colors.teal} /> : <LocateFixed size={18} color={colors.teal} />}
        <T w="bold" size={14} color={colors.teal}>Use my current location</T>
      </Pressable>
      {note ? <T size={12} color={colors.muted}>{note}</T> : null}
      <View style={{ borderRadius: radius.md, overflow: 'hidden', borderWidth: 1, borderColor: colors.line }}>
        <LiveMap
          pick
          pickup={center}
          height={190}
          onPick={(p) => {
            if (settled.current++ === 0 && !center) return; // first settle at the default view isn't a choice
            onMove(p);
          }}
        />
      </View>
      <T size={12} color={colors.muted}>
        {location ? 'Drag the map so the pin sits on your door — the ambulance, collector or nurse comes here.' : 'Search or use your location to put this address on the map.'}
      </T>
    </View>
  );
}
