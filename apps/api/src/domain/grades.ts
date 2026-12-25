/**
 * Climbing grade scales and conversion.
 *
 * Every grade is stored three ways: the label the climber typed, the scale it was typed in and
 * a numeric `gradeIndex` on a per-discipline difficulty ladder. The ladder makes grades from
 * different scales sortable and comparable, and lets every view show grades in the climber's
 * preferred scale.
 *
 * - Boulders use the Fontainebleau ladder (it is finer than the V scale). A V grade covers one
 *   or more Font grades and is indexed at the easiest of them (V3 → 6A).
 * - Routes use the French ladder, which maps one-to-one onto YDS in this table.
 *
 * Grade conversions are approximate by nature: these are the commonly published equivalents,
 * not an authority.
 */

export const DISCIPLINES = ['BOULDER', 'ROUTE'] as const;
export type Discipline = (typeof DISCIPLINES)[number];

export const BOULDER_SCALES = ['V', 'FONT'] as const;
export const ROUTE_SCALES = ['YDS', 'FRENCH'] as const;
export const GRADE_SCALES = [...BOULDER_SCALES, ...ROUTE_SCALES] as const;
export type BoulderScale = (typeof BOULDER_SCALES)[number];
export type RouteScale = (typeof ROUTE_SCALES)[number];
export type GradeScale = (typeof GRADE_SCALES)[number];

/** Fontainebleau ladder (index = position) with the V grade each step converts to. */
const BOULDER_LADDER: ReadonlyArray<{ font: string; v: string }> = [
  { font: '3', v: 'VB' },
  { font: '4', v: 'V0' },
  { font: '4+', v: 'V0' },
  { font: '5', v: 'V1' },
  { font: '5+', v: 'V2' },
  { font: '6A', v: 'V3' },
  { font: '6A+', v: 'V3' },
  { font: '6B', v: 'V4' },
  { font: '6B+', v: 'V4' },
  { font: '6C', v: 'V5' },
  { font: '6C+', v: 'V5' },
  { font: '7A', v: 'V6' },
  { font: '7A+', v: 'V7' },
  { font: '7B', v: 'V8' },
  { font: '7B+', v: 'V8' },
  { font: '7C', v: 'V9' },
  { font: '7C+', v: 'V10' },
  { font: '8A', v: 'V11' },
  { font: '8A+', v: 'V12' },
  { font: '8B', v: 'V13' },
  { font: '8B+', v: 'V14' },
  { font: '8C', v: 'V15' },
  { font: '8C+', v: 'V16' },
  { font: '9A', v: 'V17' },
];

/** French ladder (index = position) with its YDS equivalent. */
const ROUTE_LADDER: ReadonlyArray<{ french: string; yds: string }> = [
  ['4a', '5.5'],
  ['4b', '5.6'],
  ['4c', '5.7'],
  ['5a', '5.8'],
  ['5b', '5.9'],
  ['5c', '5.10a'],
  ['6a', '5.10b'],
  ['6a+', '5.10c'],
  ['6b', '5.10d'],
  ['6b+', '5.11a'],
  ['6c', '5.11b'],
  ['6c+', '5.11c'],
  ['7a', '5.11d'],
  ['7a+', '5.12a'],
  ['7b', '5.12b'],
  ['7b+', '5.12c'],
  ['7c', '5.12d'],
  ['7c+', '5.13a'],
  ['8a', '5.13b'],
  ['8a+', '5.13c'],
  ['8b', '5.13d'],
  ['8b+', '5.14a'],
  ['8c', '5.14b'],
  ['8c+', '5.14c'],
  ['9a', '5.14d'],
  ['9a+', '5.15a'],
  ['9b', '5.15b'],
  ['9b+', '5.15c'],
  ['9c', '5.15d'],
].map(([french, yds]) => ({ french, yds }));

export function disciplineOfScale(scale: GradeScale): Discipline {
  return (BOULDER_SCALES as readonly string[]).includes(scale) ? 'BOULDER' : 'ROUTE';
}

export function ladderLength(discipline: Discipline): number {
  return discipline === 'BOULDER' ? BOULDER_LADDER.length : ROUTE_LADDER.length;
}

/** The distinct grade labels of a scale, easiest first. */
export function gradesOf(scale: GradeScale): string[] {
  const labels =
    scale === 'FONT'
      ? BOULDER_LADDER.map((g) => g.font)
      : scale === 'V'
        ? BOULDER_LADDER.map((g) => g.v)
        : scale === 'FRENCH'
          ? ROUTE_LADDER.map((g) => g.french)
          : ROUTE_LADDER.map((g) => g.yds);
  return [...new Set(labels)];
}

/** Normalises user input: trims, unifies case per scale ("v4" → "V4", "6b+" → "6B+" for Font). */
export function normaliseGrade(scale: GradeScale, raw: string): string {
  const s = raw.trim().replace(/\s+/g, '');
  switch (scale) {
    case 'V':
      return s.toUpperCase();
    case 'FONT':
      return s.toUpperCase();
    case 'FRENCH':
      return s.toLowerCase();
    case 'YDS':
      return s.toLowerCase();
  }
}

export class GradeError extends Error {}

/** Ladder index of a grade label, or a GradeError when the label is not part of the scale. */
export function gradeIndex(scale: GradeScale, label: string): number {
  const g = normaliseGrade(scale, label);
  let i = -1;
  switch (scale) {
    case 'FONT':
      i = BOULDER_LADDER.findIndex((x) => x.font === g);
      break;
    case 'V':
      i = BOULDER_LADDER.findIndex((x) => x.v === g);
      break;
    case 'FRENCH':
      i = ROUTE_LADDER.findIndex((x) => x.french === g);
      break;
    case 'YDS':
      i = ROUTE_LADDER.findIndex((x) => x.yds === g);
      break;
  }
  if (i < 0) {
    throw new GradeError(
      `"${label}" is not a ${scale} grade. Expected one of: ${gradesOf(scale).join(', ')}`,
    );
  }
  return i;
}

/** Label of a ladder index in the requested scale. */
export function gradeLabel(scale: GradeScale, index: number): string {
  const discipline = disciplineOfScale(scale);
  if (!Number.isInteger(index) || index < 0 || index >= ladderLength(discipline)) {
    throw new GradeError(`Grade index ${index} is outside the ${discipline} ladder`);
  }
  if (discipline === 'BOULDER') {
    const step = BOULDER_LADDER[index]!;
    return scale === 'FONT' ? step.font : step.v;
  }
  const step = ROUTE_LADDER[index]!;
  return scale === 'FRENCH' ? step.french : step.yds;
}

/**
 * Position of an index among the distinct grades of a scale (its "rank"). Several Font steps
 * share one V grade, so for V the rank is coarser than the ladder index.
 */
export function gradeRank(scale: GradeScale, index: number): number {
  return gradesOf(scale).indexOf(gradeLabel(scale, index));
}

/** The easiest ladder index whose label in `scale` sits at `rank`. */
export function indexOfRank(scale: GradeScale, rank: number): number {
  const label = gradesOf(scale)[rank];
  if (label === undefined) throw new GradeError(`Rank ${rank} is outside the ${scale} scale`);
  return gradeIndex(scale, label);
}

export function convertGrade(from: GradeScale, label: string, to: GradeScale): string {
  if (disciplineOfScale(from) !== disciplineOfScale(to)) {
    throw new GradeError(`Cannot convert a ${from} grade to ${to}`);
  }
  return gradeLabel(to, gradeIndex(from, label));
}

/** The whole conversion table, served by GET /api/grades for pickers in the web app. */
export function gradeTable() {
  return {
    BOULDER: BOULDER_LADDER.map((g, index) => ({ index, FONT: g.font, V: g.v })),
    ROUTE: ROUTE_LADDER.map((g, index) => ({ index, FRENCH: g.french, YDS: g.yds })),
  };
}
