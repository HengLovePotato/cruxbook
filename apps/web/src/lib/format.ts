import type { ClimbStatus, Discipline, GradeScale, TickStyle } from '../api/types';

/** "2026-12-26" → "Sat 26 Dec" (or with year when not the current year). */
export function formatDate(iso: string, opts: { weekday?: boolean; today?: string } = {}): string {
  const d = new Date(`${iso}T00:00:00Z`);
  const sameYear = !opts.today || opts.today.slice(0, 4) === iso.slice(0, 4);
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'UTC',
    weekday: opts.weekday === false ? undefined : 'short',
    day: 'numeric',
    month: 'short',
    year: sameYear ? undefined : 'numeric',
  })
    .format(d)
    .replace(',', '');
}

/** Relative day label against "today" (both YYYY-MM-DD). */
export function relativeDay(iso: string, today: string): string {
  const days = Math.round(
    (Date.parse(`${today}T00:00:00Z`) - Date.parse(`${iso}T00:00:00Z`)) / 86_400_000,
  );
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days > 1 && days < 7) return `${days} days ago`;
  return formatDate(iso, { today });
}

/** Today's date (YYYY-MM-DD) in a time zone. */
export function todayIn(timeZone: string, now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

export function formatMinutes(minutes: number | null): string {
  if (!minutes) return '';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h ? `${h} h${m ? ` ${m} min` : ''}` : `${m} min`;
}

export function styleLabel(style: TickStyle, discipline: Discipline): string {
  switch (style) {
    case 'ONSIGHT':
      return 'Onsight';
    case 'FLASH':
      return 'Flash';
    case 'REDPOINT':
      return discipline === 'BOULDER' ? 'Send' : 'Redpoint';
    case 'REPEAT':
      return 'Repeat';
    case 'ATTEMPT':
      return 'Attempt';
  }
}

export const STATUS_LABELS: Record<ClimbStatus, string> = {
  NEW: 'Not tried',
  PROJECT: 'Project',
  SENT: 'Sent',
  RETIRED: 'Retired',
};

export const SCALE_LABELS: Record<GradeScale, string> = {
  V: 'V scale',
  FONT: 'Font',
  YDS: 'YDS',
  FRENCH: 'French',
};

export const plural = (n: number, word: string, many = `${word}s`) =>
  `${n} ${n === 1 ? word : many}`;
