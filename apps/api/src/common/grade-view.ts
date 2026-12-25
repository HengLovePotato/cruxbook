import type { Climb, User } from '../database/entities.js';
import { gradeLabel, type Discipline, type GradeScale } from '../domain/grades.js';

/** The display scale a user prefers for a discipline. */
export function preferredScale(user: Pick<User, 'boulderScale' | 'routeScale'>, d: Discipline) {
  return (d === 'BOULDER' ? user.boulderScale : user.routeScale) as GradeScale;
}

export interface GradeView {
  // Mirrors GradeViewDto (common/shared.dto.ts), which documents it in OpenAPI.
  /** As entered. */
  label: string;
  scale: GradeScale;
  index: number;
  /** Converted to the viewer's preferred scale for the discipline. */
  display: string;
  displayScale: GradeScale;
}

export function gradeView(
  climb: Pick<Climb, 'gradeLabel' | 'gradeScale' | 'gradeIndex' | 'discipline'>,
  user: Pick<User, 'boulderScale' | 'routeScale'>,
): GradeView {
  const displayScale = preferredScale(user, climb.discipline);
  return {
    label: climb.gradeLabel,
    scale: climb.gradeScale,
    index: climb.gradeIndex,
    display:
      displayScale === climb.gradeScale
        ? climb.gradeLabel
        : gradeLabel(displayScale, climb.gradeIndex),
    displayScale,
  };
}
