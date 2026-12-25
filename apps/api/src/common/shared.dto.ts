import { GRADE_SCALES, type GradeScale } from '../domain/grades.js';
import { ApiProperty } from '@nestjs/swagger';

export class GradeViewDto {
  /** The grade as entered, e.g. "6B+". */
  label: string;
  @ApiProperty({ enum: GRADE_SCALES })
  scale: GradeScale;
  /** Position on the discipline's difficulty ladder (comparable across scales). */
  index: number;
  /** The grade converted to the viewer's preferred scale. */
  display: string;
  @ApiProperty({ enum: GRADE_SCALES })
  displayScale: GradeScale;
}

export class ErrorDto {
  statusCode: number;
  error: string;
  /** A message, or a list of validation messages. */
  @ApiProperty({ oneOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }] })
  message: string | string[];
}
