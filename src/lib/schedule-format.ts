import type { AlarmSchedule, Weekday } from '@/types/alarm';

/** Monday first, as shown in the editor. */
export const WEEK_ORDER: readonly Weekday[] = [1, 2, 3, 4, 5, 6, 0];

export const WEEKDAY_INITIAL: Record<Weekday, string> = {
  0: 'D',
  1: 'L',
  2: 'M',
  3: 'X',
  4: 'J',
  5: 'V',
  6: 'S',
};

export const WEEKDAY_NAME: Record<Weekday, string> = {
  0: 'Domingo',
  1: 'Lunes',
  2: 'Martes',
  3: 'Miércoles',
  4: 'Jueves',
  5: 'Viernes',
  6: 'Sábado',
};

/** 435 -> "07:15" */
export function formatMinutes(min: number): string {
  const m = ((Math.round(min) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

/** "L–V", "L X V", "S D"; empty when every day is selected. */
export function formatDays(days: readonly Weekday[]): string {
  const set = new Set(days);
  if (set.size === 0 || set.size === 7) return '';
  const idx = WEEK_ORDER.map((d, i) => (set.has(d) ? i : -1)).filter((i) => i >= 0);
  const contiguous = idx.every((v, i) => i === 0 || v === idx[i - 1] + 1);
  if (contiguous && idx.length >= 3) {
    return `${WEEKDAY_INITIAL[WEEK_ORDER[idx[0]]]}–${WEEKDAY_INITIAL[WEEK_ORDER[idx[idx.length - 1]]]}`;
  }
  return idx.map((i) => WEEKDAY_INITIAL[WEEK_ORDER[i]]).join(' ');
}

/** "L–V · 07:00–09:00"; all-day schedules show only the days. */
export function formatSchedule(s: AlarmSchedule): string {
  const days = formatDays(s.days);
  const hours =
    s.startMin === s.endMin ? '' : `${formatMinutes(s.startMin)}–${formatMinutes(s.endMin)}`;
  return [days, hours].filter(Boolean).join(' · ');
}
