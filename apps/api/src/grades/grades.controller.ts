import { Controller, Get, Header } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Public } from '../common/decorators.js';
import { gradeTable } from '../domain/grades.js';
import { GradeTableDto } from './grades.dto.js';

@ApiTags('grades')
@Controller('grades')
export class GradesController {
  /** The grade conversion table used for grade pickers (public, cacheable). */
  @Public()
  @Get()
  @Header('Cache-Control', 'public, max-age=86400')
  table(): GradeTableDto {
    return gradeTable();
  }
}
