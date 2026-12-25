/**
 * Weekly climbing streaks. Climbers rarely climb every day, so the streak counts consecutive
 * ISO weeks (Monday to Sunday, in the climber's time zone) with at least one session.
 *
 * The current streak stays alive through the current week: if you climbed last week but not
 * yet this week, the streak still counts last week's run until Sunday night.
 */
import { addDays, weekStart } from './dates.js';

export interface WeeklyStreak {
  current: number;
  longest: number;
  /** True when the current week already has a session. */
  thisWeekDone: boolean;
  /** Monday of the most recent week with a session, or null. */
  lastActiveWeek: string | null;
}

export function weeklyStreak(sessionDates: readonly string[], today: string): WeeklyStreak {
  const weeks = [...new Set(sessionDates.map(weekStart))].sort();
  if (weeks.length === 0) {
    return { current: 0, longest: 0, thisWeekDone: false, lastActiveWeek: null };
  }

  let longest = 1;
  let run = 1;
  for (let i = 1; i < weeks.length; i++) {
    run = addDays(weeks[i - 1]!, 7) === weeks[i] ? run + 1 : 1;
    longest = Math.max(longest, run);
  }

  const thisWeek = weekStart(today);
  const lastWeek = addDays(thisWeek, -7);
  const active = new Set(weeks);
  // Future-dated sessions are ignored for the current streak.
  let cursor = active.has(thisWeek) ? thisWeek : lastWeek;
  let current = 0;
  while (active.has(cursor)) {
    current += 1;
    cursor = addDays(cursor, -7);
  }

  const past = weeks.filter((w) => w <= thisWeek);
  return {
    current,
    longest,
    thisWeekDone: active.has(thisWeek),
    lastActiveWeek: past.length ? past[past.length - 1]! : null,
  };
}

export interface WeekVolume {
  week: string;
  sessions: number;
  tries: number;
  sends: number;
}

/** Per-week volume for the `count` weeks ending with the week of `today`, oldest first. */
export function weeklyVolume(
  entries: ReadonlyArray<{ date: string; tries: number; sends: number; sessionId: string }>,
  today: string,
  count: number,
): WeekVolume[] {
  const end = weekStart(today);
  const weeks: WeekVolume[] = [];
  for (let i = count - 1; i >= 0; i--) {
    weeks.push({ week: addDays(end, -7 * i), sessions: 0, tries: 0, sends: 0 });
  }
  const byWeek = new Map(weeks.map((w) => [w.week, w]));
  const sessionsSeen = new Set<string>();
  for (const e of entries) {
    const w = byWeek.get(weekStart(e.date));
    if (!w) continue;
    w.tries += e.tries;
    w.sends += e.sends;
    if (!sessionsSeen.has(e.sessionId)) {
      sessionsSeen.add(e.sessionId);
      w.sessions += 1;
    }
  }
  return weeks;
}
