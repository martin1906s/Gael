import * as Location from 'expo-location';
import { useEffect, useRef, useState } from 'react';

import { useCurrentLocation } from '@/engine';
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

const PHOTON_URL = 'https://photon.komoot.io/api/';
const PHOTON_TIMEOUT_MS = 6000;

interface PhotonProps {
  osm_id?: number;
  osm_type?: string;
  name?: string;
  street?: string;
  housenumber?: string;
  district?: string;
  locality?: string;
  city?: string;
  county?: string;
  state?: string;
  country?: string;
}

interface PhotonFeature {
  geometry?: { coordinates?: [number, number] };
  properties?: PhotonProps;
}

function photonResult(f: PhotonFeature, i: number): SearchResult | null {
  const c = f.geometry?.coordinates;
  const p = f.properties;
  if (!c || !p) return null;
  const [longitude, latitude] = c;
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;

  const street = p.street ? `${p.street}${p.housenumber ? ` ${p.housenumber}` : ''}` : null;
  const title = p.name ?? street ?? p.district ?? p.city ?? p.state ?? p.country;
  if (!title) return null;

  const parts = [
    p.name ? street : null,
    p.city ?? p.locality ?? p.district ?? p.county,
    p.state,
    p.country,
  ]
    .filter((x): x is string => !!x && x !== title)
    .filter((x, k, arr) => arr.indexOf(x) === k);

  return {
    latitude,
    longitude,
    title,
    subtitle: parts.slice(0, 3).join(', '),
    suggestion: (p.name && p.name.length <= 32 ? p.name : null) ?? p.street ?? p.city ?? 'Mi alarma',
    key: `${p.osm_type ?? 'x'}${p.osm_id ?? i}-${latitude.toFixed(5)}-${longitude.toFixed(5)}`,
  };
}

async function fetchPhoton(
  query: string,
  lang: string,
  bias: LatLng | null,
  signal?: AbortSignal,
): Promise<SearchResult[]> {
  const params = new URLSearchParams({ q: query, limit: '6', lang });
  if (bias) {
    params.set('lat', bias.latitude.toFixed(4));
    params.set('lon', bias.longitude.toFixed(4));
  }
  const controller = new AbortController();
  const onAbort = () => controller.abort();
  if (signal?.aborted) controller.abort();
  signal?.addEventListener('abort', onAbort);
  const timer = setTimeout(() => controller.abort(), PHOTON_TIMEOUT_MS);
  try {
    const res = await fetch(`${PHOTON_URL}?${params.toString()}`, { signal: controller.signal });
    if (!res.ok) throw new Error(`photon ${res.status}`);
    const json = (await res.json()) as { features?: PhotonFeature[] };
    return (json.features ?? [])
      .map(photonResult)
      .filter((r): r is SearchResult => r != null)
      .filter(
        (r, i, arr) =>
          arr.findIndex((o) => o.title === r.title && o.subtitle === r.subtitle) === i,
      );
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

async function searchOs(query: string): Promise<SearchResult[]> {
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

/**
 * Autocomplete with Photon (keyless, biased to `bias`); falls back to the OS geocoder
 * when Photon is unreachable. Aborting `signal` rejects with the abort error.
 */
export async function searchAddress(
  query: string,
  bias: LatLng | null = null,
  signal?: AbortSignal,
): Promise<SearchResult[]> {
  try {
    try {
      return await fetchPhoton(query, 'es', bias, signal);
    } catch (e) {
      if (signal?.aborted) throw e;
      return await fetchPhoton(query, 'default', bias, signal);
    }
  } catch (e) {
    if (signal?.aborted) throw e;
    return searchOs(query);
  }
}

export type SearchState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'done'; results: SearchResult[] }
  | { status: 'error' };

/** Debounced address search. `submit()` searches immediately. */
export function useAddressSearch(query: string, delay = 400) {
  const [state, setState] = useState<SearchState>({ status: 'idle' });
  const reqId = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const location = useCurrentLocation();
  const biasLat = location?.latitude;
  const biasLng = location?.longitude;

  const run = async (q: string) => {
    const id = ++reqId.current;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setState({ status: 'loading' });
    try {
      const bias =
        biasLat != null && biasLng != null ? { latitude: biasLat, longitude: biasLng } : null;
      const results = await searchAddress(q, bias, controller.signal);
      if (id === reqId.current) setState({ status: 'done', results });
    } catch {
      if (id === reqId.current) setState({ status: 'error' });
    }
  };

  const trimmed = query.trim();

  useEffect(() => () => abortRef.current?.abort(), []);

  useEffect(() => {
    if (trimmed.length < 3) {
      reqId.current++;
      abortRef.current?.abort();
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
      abortRef.current?.abort();
      setState({ status: 'idle' });
    },
  };
}
