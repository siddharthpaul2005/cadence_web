import type { PacingStatus } from '../types/cadence';

export function pad2(n: number): string {
  return String(Math.floor(n)).padStart(2, '0');
}

export function formatDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

export function getTodayDateKey(): string {
  return formatDateKey(new Date());
}

export function addDaysToDateKey(dateKey: string, deltaDays: number): string {
  const d = parseDateKey(dateKey);
  d.setDate(d.getDate() + deltaDays);
  return formatDateKey(d);
}

export function getMondayWeekStartKey(dateKey: string): string {
  const d = parseDateKey(dateKey);
  const day = d.getDay(); // 0=Sun, 1=Mon..6=Sat
  const diffToMonday = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diffToMonday);
  return formatDateKey(d);
}

export function getWeekDateKeys(weekStartKey: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDaysToDateKey(weekStartKey, i));
}

export function formatDateHeader(dateKey: string): {
  weekday: string;
  monthDay: string;
  relative: string | null;
} {
  const date = parseDateKey(dateKey);
  const todayKey = getTodayDateKey();
  const yesterdayKey = addDaysToDateKey(todayKey, -1);
  const tomorrowKey = addDaysToDateKey(todayKey, 1);

  let relative: string | null = null;
  if (dateKey === todayKey) relative = 'Today';
  else if (dateKey === yesterdayKey) relative = 'Yesterday';
  else if (dateKey === tomorrowKey) relative = 'Tomorrow';

  const weekday = date.toLocaleDateString('en-US', { weekday: 'long' });
  const monthDay = date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  return { weekday, monthDay, relative };
}

export function formatShortMonthDay(dateKey: string): string {
  const date = parseDateKey(dateKey);
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function formatWeekdayShort(dateKey: string): string {
  const date = parseDateKey(dateKey);
  return date.toLocaleDateString('en-US', { weekday: 'short' });
}

export function formatWeekRangeLabel(weekStartKey: string): string {
  const weekEndKey = addDaysToDateKey(weekStartKey, 6);
  return `${formatShortMonthDay(weekStartKey)} – ${formatShortMonthDay(weekEndKey)}`;
}

export function formatMinuteOfDay(minute: number): string {
  const clamped = ((Math.round(minute) % 1440) + 1440) % 1440;
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${pad2(h)}:${pad2(m)}`;
}

export function parseTimeInputToMinute(value: string): number {
  const [hStr, mStr] = value.split(':');
  const h = Math.max(0, Math.min(23, Number(hStr) || 0));
  const m = Math.max(0, Math.min(59, Number(mStr) || 0));
  return h * 60 + m;
}

export function formatWindowRange(startMinute: number, endMinute: number): string {
  return `${formatMinuteOfDay(startMinute)}–${formatMinuteOfDay(endMinute)}`;
}

export function getWindowTotalMinutes(startMinute: number, endMinute: number): number {
  if (endMinute > startMinute) {
    return endMinute - startMinute;
  }
  return 1440 - startMinute + endMinute;
}

export function getWindowElapsedFraction(
  startMinute: number,
  endMinute: number,
  now: Date = new Date()
): number {
  const total = getWindowTotalMinutes(startMinute, endMinute);
  if (total <= 0) return 1;

  const nowMinute = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;

  if (endMinute > startMinute) {
    if (nowMinute <= startMinute) return 0;
    if (nowMinute >= endMinute) return 1;
    return (nowMinute - startMinute) / total;
  }

  // Overnight window (e.g. 10:00 -> 02:00)
  if (nowMinute >= startMinute) {
    return Math.min(1, (nowMinute - startMinute) / total);
  }
  if (nowMinute < endMinute) {
    return Math.min(1, (1440 - startMinute + nowMinute) / total);
  }
  return 0;
}

export function getPacingStatus(params: {
  selectedDateKey: string;
  todayKey: string;
  loggedMinutes: number;
  dailyTargetMinutes: number;
  windowElapsedFraction: number;
}): PacingStatus {
  const {
    selectedDateKey,
    todayKey,
    loggedMinutes,
    dailyTargetMinutes,
    windowElapsedFraction,
  } = params;

  if (selectedDateKey !== todayKey) {
    return 'LOGGED FOR DAY';
  }
  if (loggedMinutes >= dailyTargetMinutes) {
    return 'NON-NEGOTIABLE COMPLETE';
  }
  if (dailyTargetMinutes <= 0) {
    return 'ON PACE';
  }
  const progressFraction = loggedMinutes / dailyTargetMinutes;
  return progressFraction >= windowElapsedFraction ? 'ON PACE' : 'PUSH REQUIRED';
}

export function formatMinutesToHours(minutes: number): string {
  return `${(minutes / 60).toFixed(1)}h`;
}

export function formatMinutesCompact(minutes: number): string {
  const m = Math.max(0, Math.round(minutes));
  const h = Math.floor(m / 60);
  const rem = m % 60;
  if (h === 0) return `${rem}m`;
  if (rem === 0) return `${h}h`;
  return `${h}h ${rem}m`;
}

export function formatTargetRangeLabel(
  minMinutes: number,
  maxMinutes: number,
  flexible: boolean
): string {
  if (flexible) {
    return `Rest of day (${formatMinutesCompact(minMinutes)}–${formatMinutesCompact(maxMinutes)})`;
  }
  if (minMinutes === maxMinutes) {
    return `${formatMinutesCompact(minMinutes)} / day`;
  }
  return `${formatMinutesCompact(minMinutes)}–${formatMinutesCompact(maxMinutes)} / day`;
}

export function formatStopwatchDuration(elapsedMs: number): string {
  const totalSec = Math.max(0, Math.floor(elapsedMs / 1000));
  const hours = Math.floor(totalSec / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  return `${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)}`;
}
