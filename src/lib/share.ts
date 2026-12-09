import { Share } from 'react-native';

import { isAlarmIcon, type AlarmIcon } from '@/theme/alarm-icons';
import { alarmColors, type AlarmColor } from '@/theme/tokens';

export interface SharePlace {
  name: string;
  latitude: number;
  longitude: number;
  radius: number;
  icon: AlarmIcon;
  color: AlarmColor;
  address?: string;
}

export interface SharedPlaceParams {
  lat?: string | string[];
  lng?: string | string[];
  r?: string | string[];
  n?: string | string[];
  i?: string | string[];
  c?: string | string[];
}

export function buildShareUrl(alarm: SharePlace): string {
  const q = [
    `lat=${alarm.latitude.toFixed(6)}`,
    `lng=${alarm.longitude.toFixed(6)}`,
    `r=${Math.round(alarm.radius)}`,
    `n=${encodeURIComponent(alarm.name)}`,
    `i=${encodeURIComponent(alarm.icon)}`,
    `c=${encodeURIComponent(alarm.color)}`,
  ];
  return `gael://nuevo?${q.join('&')}`;
}

export async function shareAlarm(alarm: SharePlace): Promise<void> {
  const maps = `https://maps.google.com/?q=${alarm.latitude.toFixed(6)},${alarm.longitude.toFixed(6)}`;
  const message = [
    alarm.name,
    alarm.address,
    maps,
    `Ábrelo en Gael: ${buildShareUrl(alarm)}`,
  ]
    .filter(Boolean)
    .join('\n');
  await Share.share({ message });
}

const first = (v?: string | string[]) => (Array.isArray(v) ? v[0] : v);

export interface ParsedPlace {
  latitude: number;
  longitude: number;
  radius?: number;
  name?: string;
  icon?: AlarmIcon;
  color?: AlarmColor;
}

/** Validates the params of a shared link; null when the coordinates are unusable. */
export function parseSharedPlace(p: SharedPlaceParams): ParsedPlace | null {
  const lat = Number(first(p.lat));
  const lng = Number(first(p.lng));
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;

  const r = Number(first(p.r));
  const radius = Number.isFinite(r) && r >= 50 && r <= 5000 ? Math.round(r) : undefined;
  const name = first(p.n)?.trim().slice(0, 40) || undefined;
  const icon = first(p.i);
  const color = first(p.c);

  return {
    latitude: lat,
    longitude: lng,
    radius,
    name,
    icon: isAlarmIcon(icon) ? icon : undefined,
    color: (alarmColors as readonly string[]).includes(color ?? '')
      ? (color as AlarmColor)
      : undefined,
  };
}
