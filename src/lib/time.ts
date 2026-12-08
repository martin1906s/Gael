/** Spanish relative/absolute time helpers (Intl with a manual fallback for engines without RelativeTimeFormat). */

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 365 * 24 * 3600],
  ['month', 30 * 24 * 3600],
  ['week', 7 * 24 * 3600],
  ['day', 24 * 3600],
  ['hour', 3600],
  ['minute', 60],
];

const FALLBACK: Record<string, [string, string]> = {
  year: ['año', 'años'],
  month: ['mes', 'meses'],
  week: ['semana', 'semanas'],
  day: ['día', 'días'],
  hour: ['hora', 'horas'],
  minute: ['minuto', 'minutos'],
};

let rtf: Intl.RelativeTimeFormat | null = null;
try {
  if (typeof Intl !== 'undefined' && typeof Intl.RelativeTimeFormat === 'function') {
    rtf = new Intl.RelativeTimeFormat('es', { numeric: 'auto' });
  }
} catch {
  rtf = null;
}

/** "hace 5 minutos", "ayer", "hace 2 semanas"… */
export function relativeTime(at: number, now = Date.now()): string {
  const diff = Math.round((at - now) / 1000); // negative = past
  const abs = Math.abs(diff);
  if (abs < 45) return 'justo ahora';
  for (const [unit, secs] of UNITS) {
    if (abs >= secs || unit === 'minute') {
      const value = Math.round(diff / secs);
      if (rtf) return rtf.format(value, unit);
      const n = Math.abs(value);
      const word = FALLBACK[unit][n === 1 ? 0 : 1];
      return value < 0 ? `hace ${n} ${word}` : `en ${n} ${word}`;
    }
  }
  return 'justo ahora';
}

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic'];

/** "8 dic 2026, 14:05" — manual so it's identical on every JS engine. */
export function formatDateTime(at: number): string {
  const d = new Date(at);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}, ${hh}:${mm}`;
}

/** "8 dic 2026" */
export function formatDate(at: number): string {
  const d = new Date(at);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/** "14:05" */
export function formatTime(at: number): string {
  const d = new Date(at);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

const WEEKDAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MONTHS_LONG = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

/** "martes, 8 de diciembre" */
export function formatLongDate(at: number): string {
  const d = new Date(at);
  return `${WEEKDAYS[d.getDay()]}, ${d.getDate()} de ${MONTHS_LONG[d.getMonth()]}`;
}

/** Day bucket label for timelines: "Hoy", "Ayer", "martes, 8 de diciembre" (this year) or a date. */
export function dayHeading(at: number, now = Date.now()): string {
  const label = dayLabel(at, now);
  if (label === 'Hoy' || label === 'Ayer') return label;
  const d = new Date(at);
  return d.getFullYear() === new Date(now).getFullYear() ? formatLongDate(at) : formatDate(at);
}

/** Day bucket label for timelines: "Hoy", "Ayer" or a date. */
export function dayLabel(at: number, now = Date.now()): string {
  const start = (t: number) => {
    const d = new Date(t);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  };
  const days = Math.round((start(now) - start(at)) / 86400000);
  if (days === 0) return 'Hoy';
  if (days === 1) return 'Ayer';
  return formatDate(at);
}
