import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  Validate,
  ValidateNested,
  ValidatorConstraint,
  type ValidatorConstraintInterface,
} from 'class-validator';
import { LocationRefDto, NewClimbDto } from '../climbs/climbs.dto.js';
import { PageQuery } from '../common/pagination.js';
import { GradeViewDto } from '../common/shared.dto.js';
import { CLIMB_STATUSES, TICK_STYLES, type ClimbStatus, type TickStyle } from '../domain/ascent.js';
import { isIsoDate } from '../domain/dates.js';
import { DISCIPLINES, type Discipline } from '../domain/grades.js';

const trimOrNull = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() || null : value;

@ValidatorConstraint({ name: 'isoDate' })
export class IsIsoDate implements ValidatorConstraintInterface {
  validate(value: unknown) {
    return typeof value === 'string' && isIsoDate(value);
  }
  defaultMessage() {
    return '$property must be a calendar date in YYYY-MM-DD format';
  }
}

export class CreateSessionDto {
  @IsUUID()
  locationId: string;

  /** Local date of the session in your time zone. Cannot be in the future. */
  @ApiProperty({ example: '2026-12-26', format: 'date' })
  @Validate(IsIsoDate)
  date: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 720, nullable: true, type: Number })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(720)
  durationMinutes?: number | null;

  /** How strong you felt, 1 (wrecked) to 5 (flying). */
  @ApiPropertyOptional({ minimum: 1, maximum: 5, nullable: true, type: Number })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(5)
  energy?: number | null;

  @ApiPropertyOptional({ nullable: true, type: String })
  @IsOptional()
  @Transform(trimOrNull)
  @IsString()
  @MaxLength(2000)
  notes?: string | null;
}

/** Moving a session to another location is only allowed while it has no ticks. */
export class UpdateSessionDto extends PartialType(CreateSessionDto) {}

export class SessionQueryDto extends PageQuery {
  @ApiPropertyOptional({ format: 'date' })
  @IsOptional()
  @Validate(IsIsoDate)
  from?: string;

  @ApiPropertyOptional({ format: 'date' })
  @IsOptional()
  @Validate(IsIsoDate)
  to?: string;

  @IsOptional()
  @IsUUID()
  locationId?: string;
}

export class CreateTickDto {
  /** An existing climb at the session's location. Omit and send `newClimb` to create one. */
  @IsOptional()
  @IsUUID()
  climbId?: string;

  /** Creates the climb at the session's location and ticks it in one step. */
  @IsOptional()
  @ValidateNested()
  @Type(() => NewClimbDto)
  newClimb?: NewClimbDto;

  /** Goes on this climb in this session, including the sending one. */
  @ApiProperty({ minimum: 1, maximum: 200, example: 3 })
  @IsInt()
  @Min(1)
  @Max(200)
  tries: number;

  /** Did you top it (boulder) or clip the chains clean (route)? */
  @IsBoolean()
  sent: boolean;

  /** Had you seen or been told the moves before your first try? Decides onsight vs flash. */
  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  hadBeta?: boolean;

  @ApiPropertyOptional({ nullable: true, type: String })
  @IsOptional()
  @Transform(trimOrNull)
  @IsString()
  @MaxLength(2000)
  notes?: string | null;
}

export class UpdateTickDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 200 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(200)
  tries?: number;

  @IsOptional()
  @IsBoolean()
  sent?: boolean;

  @IsOptional()
  @IsBoolean()
  hadBeta?: boolean;

  @ApiPropertyOptional({ nullable: true, type: String })
  @IsOptional()
  @Transform(trimOrNull)
  @IsString()
  @MaxLength(2000)
  notes?: string | null;
}

export class SessionDto {
  id: string;
  @ApiProperty({ format: 'date' })
  date: string;
  location: LocationRefDto;
  @ApiProperty({ nullable: true, type: Number })
  durationMinutes: number | null;
  @ApiProperty({ nullable: true, type: Number })
  energy: number | null;
  @ApiProperty({ nullable: true, type: String })
  notes: string | null;
  tickCount: number;
  tries: number;
  sends: number;
  /** Hardest climb sent in this session (any style but ATTEMPT), per discipline. */
  @ApiProperty({ type: () => GradeViewDto, nullable: true })
  hardestBoulder: GradeViewDto | null;
  @ApiProperty({ type: () => GradeViewDto, nullable: true })
  hardestRoute: GradeViewDto | null;
  createdAt: Date;
}

export class TickClimbDto {
  id: string;
  name: string;
  @ApiProperty({ enum: DISCIPLINES })
  discipline: Discipline;
  grade: GradeViewDto;
  @ApiProperty({ nullable: true, type: String })
  sector: string | null;
  @ApiProperty({ enum: CLIMB_STATUSES })
  status: ClimbStatus;
}

export class TickDto {
  id: string;
  sessionId: string;
  climb: TickClimbDto;
  tries: number;
  sent: boolean;
  hadBeta: boolean;
  /** Derived from the climb's full history; see ARCHITECTURE.md. */
  @ApiProperty({ enum: TICK_STYLES })
  style: TickStyle;
  @ApiProperty({ nullable: true, type: String })
  notes: string | null;
  createdAt: Date;
}

export class SessionDetailDto extends SessionDto {
  ticks: TickDto[];
}

export class SessionPageDto {
  items: SessionDto[];
  total: number;
  limit: number;
  offset: number;
}
