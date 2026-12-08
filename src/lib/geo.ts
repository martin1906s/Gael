export interface LatLng {
  latitude: number;
  longitude: number;
}

const R = 6371000; // Earth radius in meters
const toRad = (d: number) => (d * Math.PI) / 180;

/** Great-circle distance in meters (haversine). */
export function distanceMeters(a: LatLng, b: LatLng): number {
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}

/** "850 m", "1,2 km", "12 km" (Spanish formatting). */
export function formatDistance(m: number): string {
  if (!Number.isFinite(m)) return '—';
  if (m < 1000) return `${Math.round(m / 10) * 10} m`;
  const km = m / 1000;
  return km < 10 ? `${km.toFixed(1).replace('.', ',')} km` : `${Math.round(km)} km`;
}

/** Map delta that comfortably frames a circle of `radius` meters. */
export function deltaForRadius(radius: number, latitude: number) {
  const latDelta = (radius * 2.8) / 111320;
  const lonDelta = latDelta / Math.max(0.2, Math.cos(toRad(latitude)));
  return { latitudeDelta: latDelta, longitudeDelta: lonDelta };
}
