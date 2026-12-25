import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Inject,
} from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiCookieAuth,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiTags,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators.js';
import { ErrorDto } from '../common/shared.dto.js';
import type { User } from '../database/entities.js';
import {
  ClimbDetailDto,
  ClimbPageDto,
  ClimbQueryDto,
  CreateClimbDto,
  UpdateClimbDto,
} from './climbs.dto.js';
import { ClimbsService } from './climbs.service.js';

@ApiTags('climbs')
@ApiCookieAuth()
@Controller('climbs')
export class ClimbsController {
  constructor(@Inject(ClimbsService) private readonly climbs: ClimbsService) {}

  /** Your boulders and routes, filterable by discipline, status, location and text. */
  @Get()
  list(@CurrentUser() user: User, @Query() q: ClimbQueryDto): Promise<ClimbPageDto> {
    return this.climbs.list(user, q);
  }

  @Post()
  @ApiUnprocessableEntityResponse({ type: ErrorDto, description: 'Unknown grade or wrong scale' })
  create(@CurrentUser() user: User, @Body() dto: CreateClimbDto): Promise<ClimbDetailDto> {
    return this.climbs.create(user, dto);
  }

  /** A climb with its full tick history. */
  @Get(':id')
  @ApiNotFoundResponse({ type: ErrorDto })
  get(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string): Promise<ClimbDetailDto> {
    return this.climbs.detail(user, id);
  }

  @Patch(':id')
  @ApiNotFoundResponse({ type: ErrorDto })
  @ApiConflictResponse({ type: ErrorDto, description: 'Discipline/location locked by ticks' })
  @ApiUnprocessableEntityResponse({ type: ErrorDto })
  update(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateClimbDto,
  ): Promise<ClimbDetailDto> {
    return this.climbs.update(user, id, dto);
  }

  /** Gives up on a project (NEW or PROJECT → RETIRED). Sent climbs cannot be retired. */
  @Post(':id/retire')
  @HttpCode(200)
  @ApiConflictResponse({ type: ErrorDto, description: 'Already sent or retired' })
  retire(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ClimbDetailDto> {
    return this.climbs.retire(user, id);
  }

  /** Takes a retired climb back on (RETIRED → NEW or PROJECT). */
  @Post(':id/reopen')
  @HttpCode(200)
  @ApiConflictResponse({ type: ErrorDto, description: 'Not retired' })
  reopen(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ClimbDetailDto> {
    return this.climbs.reopen(user, id);
  }

  /** Deletes the climb and all of its ticks. */
  @Delete(':id')
  @HttpCode(204)
  @ApiNoContentResponse()
  @ApiNotFoundResponse({ type: ErrorDto })
  async remove(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    await this.climbs.remove(user, id);
  }
}
