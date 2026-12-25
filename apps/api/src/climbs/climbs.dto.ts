import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsIn, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
import { PageQuery } from '../common/pagination.js';
import { GradeViewDto } from '../common/shared.dto.js';
import { LOCATION_KINDS, type LocationKind } from '../database/entities.js';
import {
  CLIMB_STATUSES,
  TICK_STYLES,
  type ClimbStatus,
  type TickStyle,
} from '../domain/ascent.js';
import { DISCIPLINES, GRADE_SCALES, type Discipline, type GradeScale } from '../domain/grades.js';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const trimOrNull = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() || null : value;

/** The fields that describe a climb, shared by create and inline-create-with-tick. */
export class NewClimbDto {
  @ApiProperty({ example: 'The Pinch' })
  @Transform(trim)
  @IsString()
  @MinLength(1, { message: 'name must not be empty' })
  @MaxLength(100)
  name: string;

  @ApiProperty({ enum: DISCIPLINES })
  @IsIn(DISCIPLINES)
  discipline: Discipline;

  /** The scale `grade` is written in; must belong to the discipline (V/FONT or YDS/FRENCH). */
  @ApiProperty({ enum: GRADE_SCALES })
  @IsIn(GRADE_SCALES)
  gradeScale: GradeScale;

  @ApiProperty({ example: 'V4' })
  @IsString()
  @MinLength(1)
  @MaxLength(8)
  grade: string;

  @ApiPropertyOptional({ example: 'Cave, yellow holds', nullable: true, type: String })
  @IsOptional()
  @Transform(trimOrNull)
  @IsString()
  @MaxLength(60)
  sector?: string | null;

  @ApiPropertyOptional({ nullable: true, type: String })
  @IsOptional()
  @Transform(trimOrNull)
  @IsString()
  @MaxLength(2000)
  notes?: string | null;
}

export class CreateClimbDto extends NewClimbDto {
  @IsUUID()
  locationId: string;
}

export class UpdateClimbDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MinLength(1, { message: 'name must not be empty' })
  @MaxLength(100)
  name?: string;

  /** Changing discipline or location is only allowed before the first tick. */
  @ApiPropertyOptional({ enum: DISCIPLINES })
  @IsOptional()
  @IsIn(DISCIPLINES)
  discipline?: Discipline;

  @IsOptional()
  @IsUUID()
  locationId?: string;

  /** Send together with `grade`. */
  @ApiPropertyOptional({ enum: GRADE_SCALES })
  @IsOptional()
  @IsIn(GRADE_SCALES)
  gradeScale?: GradeScale;

  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(8)
  grade?: string;

  @ApiPropertyOptional({ nullable: true, type: String })
  @IsOptional()
  @Transform(trimOrNull)
  @IsString()
  @MaxLength(60)
  sector?: string | null;

  @ApiPropertyOptional({ nullable: true, type: String })
  @IsOptional()
  @Transform(trimOrNull)
  @IsString()
  @MaxLength(2000)
  notes?: string | null;
}

export const CLIMB_SORTS = ['recent', 'grade', 'name'] as const;
export type ClimbSort = (typeof CLIMB_SORTS)[number];

export class ClimbQueryDto extends PageQuery {
  @ApiPropertyOptional({ enum: DISCIPLINES })
  @IsOptional()
  @IsIn(DISCIPLINES)
  discipline?: Discipline;

  @ApiPropertyOptional({ enum: CLIMB_STATUSES })
  @IsOptional()
  @IsIn(CLIMB_STATUSES)
  status?: ClimbStatus;

  @IsOptional()
  @IsUUID()
  locationId?: string;

  /** Case-insensitive search in name and sector. */
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(100)
  q?: string;

  @ApiPropertyOptional({ enum: CLIMB_SORTS, default: 'recent' })
  @IsOptional()
  @IsIn(CLIMB_SORTS)
  sort?: ClimbSort;
}

export class LocationRefDto {
  id: string;
  name: string;
  @ApiProperty({ enum: LOCATION_KINDS })
  kind: LocationKind;
}

export class ClimbDto {
  id: string;
  name: string;
  @ApiProperty({ enum: DISCIPLINES })
  discipline: Discipline;
  @Type(() => GradeViewDto)
  grade: GradeViewDto;
  @ApiProperty({ nullable: true, type: String })
  sector: string | null;
  @ApiProperty({ nullable: true, type: String })
  notes: string | null;
  @ApiProperty({ enum: CLIMB_STATUSES })
  status: ClimbStatus;
  /** Style of the first send (ONSIGHT, FLASH or REDPOINT), null while unsent. */
  @ApiProperty({ enum: TICK_STYLES, nullable: true })
  sendStyle: TickStyle | null;
  @ApiProperty({ nullable: true, type: String, format: 'date' })
  sentOn: string | null;
  triesToSend: number;
  sessionsToSend: number;
  totalTries: number;
  repeats: number;
  @ApiProperty({ nullable: true, type: String, format: 'date-time' })
  retiredAt: Date | null;
  location: LocationRefDto;
  @ApiProperty({ nullable: true, type: String, format: 'date' })
  lastTickedOn: string | null;
  createdAt: Date;
}

export class ClimbTickDto {
  id: string;
  sessionId: string;
  @ApiProperty({ format: 'date' })
  date: string;
  tries: number;
  sent: boolean;
  hadBeta: boolean;
  @ApiProperty({ enum: TICK_STYLES })
  style: TickStyle;
  @ApiProperty({ nullable: true, type: String })
  notes: string | null;
}

export class ClimbDetailDto extends ClimbDto {
  /** Every tick on this climb, oldest first. */
  ticks: ClimbTickDto[];
}

export class ClimbPageDto {
  items: ClimbDto[];
  total: number;
  limit: number;
  offset: number;
}
