export class BoulderGradeDto {
  index: number;
  FONT: string;
  V: string;
}

export class RouteGradeDto {
  index: number;
  FRENCH: string;
  YDS: string;
}

export class GradeTableDto {
  /** Fontainebleau ladder with V equivalents, easiest first. */
  BOULDER: BoulderGradeDto[];
  /** French ladder with YDS equivalents, easiest first. */
  ROUTE: RouteGradeDto[];
}
