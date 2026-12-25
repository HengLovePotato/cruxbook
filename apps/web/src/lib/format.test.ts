import { describe, expect, it } from 'vitest';
import { formatDate, formatMinutes, plural, relativeDay, styleLabel, todayIn } from './format';

describe('format', () => {
  it('formats dates with and without the year', () => {
    expect(formatDate('2026-12-26')).toBe('Sat 26 Dec');
    expect(formatDate('2025-03-01', { today: '2026-12-26' })).toBe('Sat 1 Mar 2025');
    expect(formatDate('2026-12-26', { weekday: false })).toBe('26 Dec');
  });

  it('labels recent days relatively', () => {
    expect(relativeDay('2026-12-26', '2026-12-26')).toBe('Today');
    expect(relativeDay('2026-12-25', '2026-12-26')).toBe('Yesterday');
    expect(relativeDay('2026-12-22', '2026-12-26')).toBe('4 days ago');
    expect(relativeDay('2026-12-01', '2026-12-26')).toBe('Tue 1 Dec');
  });

  it('names styles per discipline', () => {
    expect(styleLabel('REDPOINT', 'BOULDER')).toBe('Send');
    expect(styleLabel('REDPOINT', 'ROUTE')).toBe('Redpoint');
    expect(styleLabel('ONSIGHT', 'ROUTE')).toBe('Onsight');
  });

  it('formats durations and plurals', () => {
    expect(formatMinutes(null)).toBe('');
    expect(formatMinutes(45)).toBe('45 min');
    expect(formatMinutes(120)).toBe('2 h');
    expect(formatMinutes(135)).toBe('2 h 15 min');
    expect(plural(1, 'try', 'tries')).toBe('1 try');
    expect(plural(3, 'try', 'tries')).toBe('3 tries');
    expect(plural(0, 'session')).toBe('0 sessions');
  });

  it('computes today in a time zone', () => {
    expect(todayIn('Asia/Kuala_Lumpur', new Date('2026-12-25T20:00:00Z'))).toBe('2026-12-26');
  });
});
