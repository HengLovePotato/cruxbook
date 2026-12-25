import type { BoulderScale, Discipline, GradeScale, GradeTable, RouteScale } from '../api/types';
import type { ClimbFormValues } from '../pages/ClimbForm';

export const scalesOf = (d: Discipline): GradeScale[] =>
  d === 'BOULDER' ? ['V', 'FONT'] : ['YDS', 'FRENCH'];

/** Distinct grade labels of a scale, easiest first. */
export function gradesOf(table: GradeTable, scale: GradeScale): string[] {
  const rows: Array<Record<string, unknown>> =
    scale === 'V' || scale === 'FONT' ? table.BOULDER : table.ROUTE;
  return [...new Set(rows.map((r) => r[scale] as string))];
}

/** A sensible starting grade for new climbs: roughly the middle of the ladder. */
export function defaultGrade(table: GradeTable, scale: GradeScale): string {
  const grades = gradesOf(table, scale);
  const preferred: Record<GradeScale, string> = { V: 'V3', FONT: '6A', YDS: '5.10a', FRENCH: '6a' };
  return grades.includes(preferred[scale]) ? preferred[scale] : (grades[0] ?? '');
}

/** Blank values for the climb form, in the climber's preferred boulder scale. */
export function emptyClimb(
  table: GradeTable,
  prefs: { boulderScale: BoulderScale; routeScale: RouteScale },
  locationId = '',
): ClimbFormValues {
  return {
    locationId,
    name: '',
    discipline: 'BOULDER',
    gradeScale: prefs.boulderScale,
    grade: defaultGrade(table, prefs.boulderScale),
    sector: '',
    notes: '',
  };
}
