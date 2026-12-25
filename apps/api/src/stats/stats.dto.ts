import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { ClimbDto } from '../climbs/climbs.dto.js';
import { GradeViewDto } from '../common/shared.dto.js';
import { SessionDto } from '../sessions/sessions.dto.js';
import { TICK_STYLES, type TickStyle } from '../domain/ascent.js';
import { DISCIPLINES, GRADE_SCALES, type Discipline, type GradeScale } from '../domain/grades.js';

export class StreakDto {
  /** Consecutive ISO weeks with a session, ending this week (or last week until Sunday). */
  current: number;
  longest: number;
  thisWeekDone: boolean;
  @ApiProperty({ nullable: true, type: String, format: 'date' })
  lastActiveWeek: string | null;
}

export class WeekVolumeDto {
  /** Monday of the week. */
  @ApiProperty({ format: 'date' })
  week: string;
  sessions: number;
  tries: number;
  sends: number;
}

export class BestSendDto {
  climbId: string;
  name: string;
  grade: GradeViewDto;
  @ApiProperty({ format: 'date' })
  sentOn: string;
  @ApiProperty({ enum: TICK_STYLES })
  style: TickStyle;
}

export class DisciplineBestDto {
  @ApiProperty({ enum: DISCIPLINES })
  discipline: Discipline;
  @ApiProperty({ type: () => BestSendDto, nullable: true })
  allTime: BestSendDto | null;
  /** Hardest first send in the last 90 days. */
  @ApiProperty({ type: () => BestSendDto, nullable: true })
  recent: BestSendDto | null;
  /** Hardest onsight or flash ever. */
  @ApiProperty({ type: () => BestSendDto, nullable: true })
  firstGo: BestSendDto | null;
}

export class TotalsDto {
  sessions: number;
  climbs: number;
  sends: number;
  projects: number;
}

export class OverviewDto {
  /** Today in your time zone. */
  @ApiProperty({ format: 'date' })
  today: string;
  streak: StreakDto;
  thisWeek: WeekVolumeDto;
  /** The last 12 weeks, oldest first. */
  weeks: WeekVolumeDto[];
  best: DisciplineBestDto[];
  /** Up to five active projects, most recently tried first. */
  projects: ClimbDto[];
  recentSessions: SessionDto[];
  totals: TotalsDto;
}

export class PyramidQueryDto {
  @ApiProperty({ enum: DISCIPLINES })
  @IsIn(DISCIPLINES)
  discipline: Discipline;

  /** Look-back window in days; 0 means all time. */
  @ApiPropertyOptional({ default: 90, minimum: 0, maximum: 3650 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(3650)
  days = 90;

  /** Scale to draw the pyramid in; defaults to your preferred scale for the discipline. */
  @ApiPropertyOptional({ enum: GRADE_SCALES })
  @IsOptional()
  @IsIn(GRADE_SCALES)
  scale?: GradeScale;

  /** Target grade (in `scale`); defaults to one grade above your hardest send in the window. */
  @IsOptional()
  @IsString()
  @MaxLength(8)
  target?: string;
}

export class PyramidStylesDto {
  ONSIGHT: number;
  FLASH: number;
  REDPOINT: number;
}

export class PyramidLevelDto {
  grade: string;
  rank: number;
  /** Ideal sends at this level (1, 2, 4, 8 going down). */
  target: number;
  sends: number;
  missing: number;
  byStyle: PyramidStylesDto;
}

export class PyramidDto {
  @ApiProperty({ enum: DISCIPLINES })
  discipline: Discipline;
  @ApiProperty({ enum: GRADE_SCALES })
  scale: GradeScale;
  days: number;
  /** First day of the window, or null for all time. */
  @ApiProperty({ nullable: true, type: String, format: 'date' })
  from: string | null;
  @ApiProperty({ nullable: true, type: String })
  targetGrade: string | null;
  @ApiProperty({ nullable: true, type: String })
  maxGrade: string | null;
  totalSends: number;
  ready: boolean;
  /** Target level first, then each grade below it. */
  levels: PyramidLevelDto[];
  advice: string;
}
