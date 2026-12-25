/**
 * Grade pyramid: how many first sends a climber has at each grade, and what is missing below a
 * target grade. The classic training pyramid doubles at each step down: to support one send at
 * the target you want 2 at the grade below, 4 below that and 8 below that.
 *
 * Levels are the distinct grades of the display scale (so a V-scale pyramid groups 6A and 6A+
 * together as V3).
 */
import type { TickStyle } from './ascent.js';
import { gradeRank, gradesOf, type GradeScale } from './grades.js';

export const PYRAMID_DEPTH = 4;

export interface PyramidSend {
  gradeIndex: number;
  style: TickStyle;
}

export interface PyramidLevel {
  grade: string;
  rank: number;
  /** Ideal number of sends at this level for the target (1, 2, 4, 8). */
  target: number;
  sends: number;
  missing: number;
  byStyle: { ONSIGHT: number; FLASH: number; REDPOINT: number };
}

export interface Pyramid {
  scale: GradeScale;
  targetGrade: string | null;
  /** Hardest grade sent in the window, or null when there are no sends. */
  maxGrade: string | null;
  totalSends: number;
  /** True when every level below the target is filled: time to try the target grade. */
  ready: boolean;
  levels: PyramidLevel[];
  /** Plain-language suggestion of what to climb next. */
  advice: string;
}

/**
 * @param targetRank rank of the target grade in `scale`; defaults to one grade above the
 *                   hardest send (or the easiest grade when nothing has been sent).
 */
export function buildPyramid(
  scale: GradeScale,
  sends: readonly PyramidSend[],
  targetRank?: number,
): Pyramid {
  const grades = gradesOf(scale);
  const firstSends = sends.filter(
    (s) => s.style === 'ONSIGHT' || s.style === 'FLASH' || s.style === 'REDPOINT',
  );
  const ranks = firstSends.map((s) => gradeRank(scale, s.gradeIndex));
  const maxRank = ranks.length ? Math.max(...ranks) : -1;
  const top = Math.min(
    grades.length - 1,
    Math.max(0, targetRank ?? (maxRank < 0 ? 0 : maxRank + 1)),
  );

  const levels: PyramidLevel[] = [];
  for (let depth = 0; depth < PYRAMID_DEPTH && top - depth >= 0; depth++) {
    const rank = top - depth;
    const here = firstSends.filter((_, i) => ranks[i] === rank);
    const target = 2 ** depth;
    const byStyle = { ONSIGHT: 0, FLASH: 0, REDPOINT: 0 };
    for (const s of here) byStyle[s.style as keyof typeof byStyle] += 1;
    levels.push({
      grade: grades[rank]!,
      rank,
      target,
      sends: here.length,
      missing: Math.max(0, target - here.length),
      byStyle,
    });
  }

  const below = levels.slice(1);
  const ready = below.every((l) => l.missing === 0);
  const targetGrade = levels[0]?.grade ?? null;
  let advice: string;
  if (firstSends.length === 0) {
    advice = 'No sends in this window yet. Log a session to start your pyramid.';
  } else if (ready) {
    advice = `Your base is solid. Start projecting ${targetGrade}.`;
  } else {
    const gaps = below
      .filter((l) => l.missing > 0)
      .map((l) => `${l.missing} more ${l.grade}`)
      .join(', ');
    advice = `To support a ${targetGrade} project, add ${gaps}.`;
  }

  return {
    scale,
    targetGrade,
    maxGrade: maxRank < 0 ? null : grades[maxRank]!,
    totalSends: firstSends.length,
    ready,
    levels,
    advice,
  };
}
