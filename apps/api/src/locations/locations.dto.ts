import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { LOCATION_KINDS, type LocationKind } from '../database/entities.js';

const trimOrNull = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() || null : value;
const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class CreateLocationDto {
  @ApiProperty({ example: 'Boulder Barn' })
  @Transform(trim)
  @IsString()
  @MinLength(1, { message: 'name must not be empty' })
  @MaxLength(80)
  name: string;

  @ApiProperty({ enum: LOCATION_KINDS })
  @IsIn(LOCATION_KINDS)
  kind: LocationKind;

  @ApiPropertyOptional({ example: 'Sheffield', nullable: true, type: String })
  @IsOptional()
  @Transform(trimOrNull)
  @IsString()
  @MaxLength(80)
  area?: string | null;

  @ApiPropertyOptional({ nullable: true, type: String })
  @IsOptional()
  @Transform(trimOrNull)
  @IsString()
  @MaxLength(2000)
  notes?: string | null;
}

export class UpdateLocationDto extends PartialType(CreateLocationDto) {
  /** Archived locations are hidden from pickers but keep their history. */
  @IsOptional()
  @IsBoolean()
  archived?: boolean;
}

export class LocationQueryDto {
  /** Include archived locations (default false). */
  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  includeArchived?: boolean;
}

export class LocationDto {
  id: string;
  name: string;
  @ApiProperty({ enum: LOCATION_KINDS })
  kind: LocationKind;
  @ApiProperty({ nullable: true, type: String })
  area: string | null;
  @ApiProperty({ nullable: true, type: String })
  notes: string | null;
  archived: boolean;
  climbCount: number;
  sessionCount: number;
  @ApiProperty({ nullable: true, type: String, format: 'date' })
  lastSessionOn: string | null;
  createdAt: Date;
}
