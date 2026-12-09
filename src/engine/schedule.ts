import type { GeoAlarm, Weekday } from '@/types/alarm';

/** True when the alarm has no schedule, or `date` falls inside its active window. */
export function isScheduleActive(alarm: Pick<GeoAlarm, 'schedule'>, date: Date = new Date()): boolean {
  const s = alarm.schedule;
  if (!s) return true;
  const day = date.getDay() as Weekday;
  const minutes = date.getHours() * 60 + date.getMinutes();
  const has = (d: number) => s.days.includes(((d + 7) % 7) as Weekday);
  if (s.startMin === s.endMin) return has(day);
  if (s.startMin < s.endMin) return has(day) && minutes >= s.startMin && minutes < s.endMin;
  return (has(day) && minutes >= s.startMin) || (has(day - 1) && minutes < s.endMin);
}

/** Enabled and inside its schedule window: the alarms the engine actually watches. */
export const isArmed = (alarm: GeoAlarm, date: Date = new Date()) =>
  alarm.enabled && isScheduleActive(alarm, date);
