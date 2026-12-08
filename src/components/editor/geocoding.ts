import * as Location from 'expo-location';
import { useEffect, useRef, useState } from 'react';

import type { LatLng } from '@/lib/geo';

export interface PlaceLabel {
  /** Main line: street + number, or place name. */
  title: string;
  /** Secondary line: district, city. */
  subtitle: string;
  /** Short suggestion for an alarm name. */
  suggestion: string;
}

export interface SearchResult extends PlaceLabel, LatLng {
  key: string;
}

const isNumeric = (s: string) => /^[\d\s\-/]+$/.test(s);

export function formatAddress(a: Location.LocationGeocodedAddress): PlaceLabel {
  const street = a.street ? `${a.street}${a.streetNumber ? ` ${a.streetNumber}` : ''}` : null;
  const name = a.name && !isNumeric(a.name) ? a.name : null;
  const title = street ?? name ?? a.district ?? a.city ?? a.region ?? 'Lugar sin nombre';

  const parts = [a.district, a.city ?? a.subregion, a.region]
    .filter((p): p is string => !!p && p !== title)
    .filter((p, i, arr) => arr.indexOf(p) === i);
  const subtitle = parts.slice(0, 2).join(', ') || (a.country ?? '');

  const suggestion =
    (name && name.length <= 32 && name !== street ? name : null) ??
    a.street ??
    a.district ??
    a.city ??
    'Mi alarma';

  return { title, subtitle, suggestion };
}

export function coordsLabel({ latitude, longitude }: LatLng): PlaceLabel {
  const t = `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
  return {
    title: t,
    subtitle: 'Ubicación en el mapa',
    suggestion: 'Mi alarma',
  };
}

/**
 * Debounced reverse geocoding of `coord`. Stale responses are dropped.
 * Returns null while the first lookup is pending.
 */
export function useReverseGeocode(coord: LatLng | null, delay = 450) {
  const [result, setResult] = useState<{
    key: string;
    label: PlaceLabel;
  } | null>(null);
  const reqId = useRef(0);

  const lat = coord?.latitude;
  const lng = coord?.longitude;
  const key = lat == null || lng == null ? null : `${lat.toFixed(6)},${lng.toFixed(6)}`;

  useEffect(() => {
    if (lat == null || lng == null || key == null) return;
    const id = ++reqId.current;
    const timer = setTimeout(async () => {
      let next: PlaceLabel;
      try {
        const res = await Location.reverseGeocodeAsync({
          latitude: lat,
          longitude: lng,
        });
        next = res[0] ? formatAddress(res[0]) : coordsLabel({ latitude: lat, longitude: lng });
      } catch {
        next = coordsLabel({ latitude: lat, longitude: lng });
      }
      if (id === reqId.current) setResult({ key, label: next });
    }, delay);
    return () => clearTimeout(timer);
  }, [lat, lng, key, delay]);

  return {
    label: result?.label ?? null,
    loading: key != null && result?.key !== key,
  };
}

/** Forward geocoding with reverse-geocoded labels, up to 5 results. */
export async function searchAddress(query: string): Promise<SearchResult[]> {
  const found = await Location.geocodeAsync(query);
  const top = found.slice(0, 5);
  const labelled = await Promise.all(
    top.map(async (p, i): Promise<SearchResult> => {
      const ll = { latitude: p.latitude, longitude: p.longitude };
      let label: PlaceLabel;
      try {
        const r = await Location.reverseGeocodeAsync(ll);
        label = r[0] ? formatAddress(r[0]) : { ...coordsLabel(ll), title: query };
      } catch {
        label = { ...coordsLabel(ll), title: query };
      }
      return {
        ...ll,
        ...label,
        key: `${i}-${p.latitude.toFixed(5)}-${p.longitude.toFixed(5)}`,
      };
    }),
  );
  // Drop duplicates that resolve to the same label.
  return labelled.filter(
    (r, i, arr) => arr.findIndex((o) => o.title === r.title && o.subtitle === r.subtitle) === i,
  );
}

export type SearchState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'done'; results: SearchResult[] }
  | { status: 'error' };

/** Debounced address search. `submit()` searches immediately. */
export function useAddressSearch(query: string, delay = 500) {
  const [state, setState] = useState<SearchState>({ status: 'idle' });
  const reqId = useRef(0);

  const run = async (q: string) => {
    const id = ++reqId.current;
    setState({ status: 'loading' });
    try {
      const results = await searchAddress(q);
      if (id === reqId.current) setState({ status: 'done', results });
    } catch {
      if (id === reqId.current) setState({ status: 'error' });
    }
  };

  const trimmed = query.trim();

  useEffect(() => {
    if (trimmed.length < 3) {
      reqId.current++;
      return;
    }
    const timer = setTimeout(() => run(trimmed), delay);
    return () => clearTimeout(timer);
  }, [trimmed, delay]);

  return {
    state: trimmed.length < 2 ? ({ status: 'idle' } as const) : state,
    submit: () => {
      if (trimmed.length >= 2) run(trimmed);
    },
    reset: () => {
      reqId.current++;
      setState({ status: 'idle' });
    },
  };
}
