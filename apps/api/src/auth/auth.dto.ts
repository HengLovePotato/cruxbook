import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  Validate,
  ValidatorConstraint,
  type ValidatorConstraintInterface,
} from 'class-validator';
import { isValidTimeZone } from '../domain/dates.js';
import {
  BOULDER_SCALES,
  ROUTE_SCALES,
  type BoulderScale,
  type RouteScale,
} from '../domain/grades.js';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const lower = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

@ValidatorConstraint({ name: 'timeZone' })
export class IsTimeZone implements ValidatorConstraintInterface {
  validate(value: unknown) {
    return typeof value === 'string' && isValidTimeZone(value);
  }
  defaultMessage() {
    return 'timezone must be an IANA time zone such as Europe/London';
  }
}

export class RegisterDto {
  @ApiProperty({ example: 'alex@example.com' })
  @Transform(lower)
  @IsEmail({}, { message: 'email must be a valid email address' })
  @MaxLength(254)
  email: string;

  /** At least 10 characters. */
  @ApiProperty({ example: 'correct horse battery', minLength: 10 })
  @IsString()
  @MinLength(10, { message: 'password must be at least 10 characters' })
  @MaxLength(200)
  password: string;

  @ApiProperty({ example: 'Alex' })
  @Transform(trim)
  @IsString()
  @MinLength(1, { message: 'displayName must not be empty' })
  @MaxLength(60)
  displayName: string;

  @ApiPropertyOptional({ example: 'Europe/London', default: 'UTC' })
  @IsOptional()
  @Validate(IsTimeZone)
  timezone?: string;

  @ApiPropertyOptional({ enum: BOULDER_SCALES, default: 'V' })
  @IsOptional()
  @IsIn(BOULDER_SCALES)
  boulderScale?: BoulderScale;

  @ApiPropertyOptional({ enum: ROUTE_SCALES, default: 'YDS' })
  @IsOptional()
  @IsIn(ROUTE_SCALES)
  routeScale?: RouteScale;
}

export class LoginDto {
  @ApiProperty({ example: 'demo@cruxbook.app' })
  @Transform(lower)
  @IsEmail({}, { message: 'email must be a valid email address' })
  email: string;

  @ApiProperty({ example: 'cruxbook-demo' })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  password: string;
}

export class UpdateProfileDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MinLength(1, { message: 'displayName must not be empty' })
  @MaxLength(60)
  displayName?: string;

  @IsOptional()
  @Validate(IsTimeZone)
  timezone?: string;

  @ApiPropertyOptional({ enum: BOULDER_SCALES })
  @IsOptional()
  @IsIn(BOULDER_SCALES)
  boulderScale?: BoulderScale;

  @ApiPropertyOptional({ enum: ROUTE_SCALES })
  @IsOptional()
  @IsIn(ROUTE_SCALES)
  routeScale?: RouteScale;
}

export class UserDto {
  id: string;
  email: string;
  displayName: string;
  @ApiProperty({ enum: BOULDER_SCALES })
  boulderScale: BoulderScale;
  @ApiProperty({ enum: ROUTE_SCALES })
  routeScale: RouteScale;
  timezone: string;
  createdAt: Date;
}

export class SessionStateDto {
  /** The signed-in climber, or null when there is no valid session cookie. */
  @ApiProperty({ type: () => UserDto, nullable: true })
  user: UserDto | null;
}
