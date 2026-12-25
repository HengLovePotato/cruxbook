import { Controller, Get, Query, Inject } from '@nestjs/common';
import { ApiCookieAuth, ApiTags, ApiUnprocessableEntityResponse } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators.js';
import { ErrorDto } from '../common/shared.dto.js';
import type { User } from '../database/entities.js';
import { OverviewDto, PyramidDto, PyramidQueryDto } from './stats.dto.js';
import { StatsService } from './stats.service.js';

@ApiTags('stats')
@ApiCookieAuth()
@Controller('stats')
export class StatsController {
  constructor(@Inject(StatsService) private readonly stats: StatsService) {}

  /** Dashboard data: streak, weekly volume, best sends, projects and recent sessions. */
  @Get('overview')
  overview(@CurrentUser() user: User): Promise<OverviewDto> {
    return this.stats.overview(user);
  }

  /** Grade pyramid of first sends in a window, with what is missing below the target. */
  @Get('pyramid')
  @ApiUnprocessableEntityResponse({ type: ErrorDto, description: 'Unknown target grade or scale' })
  pyramid(@CurrentUser() user: User, @Query() q: PyramidQueryDto): Promise<PyramidDto> {
    return this.stats.pyramid(user, q);
  }
}
