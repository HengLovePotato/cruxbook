import { describe, expect, it } from 'vitest';
import { addDays, daysBetween, isIsoDate, isValidTimeZone, todayIn, weekStart } from './dates.js';
import { weeklyStreak, weeklyVolume } from './streak.js';

describe('dates', () => {
  it('validates ISO dates strictly', () => {
    expect(isIsoDate('2026-02-28')).toBe(true);
    expect(isIsoDate('2026-02-30')).toBe(false);
    expect(isIsoDate('26-1-1')).toBe(false);
  });
  it('validates time zones', () => {
    expect(isValidTimeZone('Asia/Kuala_Lumpur')).toBe(true);
    expect(isValidTimeZone('Mars/Olympus')).toBe(false);
  });
  it('computes today in a time zone', () => {
    const now = new Date('2026-12-25T20:00:00Z');
    expect(todayIn('UTC', now)).toBe('2026-12-25');
    expect(todayIn('Asia/Kuala_Lumpur', now)).toBe('2026-12-26');
  });
  it('does date arithmetic across month ends', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(daysBetween('2026-03-01', '2026-03-31')).toBe(30);
  });
  it('finds the Monday of the week', () => {
    expect(weekStart('2026-12-26')).toBe('2026-12-21'); // Saturday
    expect(weekStart('2026-12-21')).toBe('2026-12-21'); // Monday
    expect(weekStart('2026-12-27')).toBe('2026-12-21'); // Sunday
  });
});

describe('weeklyStreak', () => {
  const today = '2026-12-26'; // Saturday; week starts 2026-12-21

  it('is zero with no sessions', () => {
    expect(weeklyStreak([], today)).toEqual({
      current: 0,
      longest: 0,
      thisWeekDone: false,
      lastActiveWeek: null,
    });
  });

  it('counts consecutive weeks including this one', () => {
    const s = weeklyStreak(['2026-12-22', '2026-12-15', '2026-12-17', '2026-12-08'], today);
    expect(s).toMatchObject({ current: 3, longest: 3, thisWeekDone: true });
  });

  it('stays alive through the current week when last week was climbed', () => {
    const s = weeklyStreak(['2026-12-14', '2026-12-07'], today);
    expect(s).toMatchObject({ current: 2, thisWeekDone: false, lastActiveWeek: '2026-12-14' });
  });

  it('breaks after a full week without climbing but remembers the longest run', () => {
    const s = weeklyStreak(['2026-11-02', '2026-11-09', '2026-11-16', '2026-12-07'], today);
    expect(s.current).toBe(0);
    expect(s.longest).toBe(3);
  });
});

describe('weeklyVolume', () => {
  it('buckets ticks per week and counts each session once', () => {
    const vol = weeklyVolume(
      [
        { date: '2026-12-22', tries: 5, sends: 2, sessionId: 'a' },
        { date: '2026-12-22', tries: 3, sends: 1, sessionId: 'a' },
        { date: '2026-12-16', tries: 4, sends: 0, sessionId: 'b' },
        { date: '2026-01-01', tries: 9, sends: 9, sessionId: 'old' },
      ],
      '2026-12-26',
      3,
    );
    expect(vol).toEqual([
      { week: '2026-12-07', sessions: 0, tries: 0, sends: 0 },
      { week: '2026-12-14', sessions: 1, tries: 4, sends: 0 },
      { week: '2026-12-21', sessions: 1, tries: 8, sends: 3 },
    ]);
  });
});
