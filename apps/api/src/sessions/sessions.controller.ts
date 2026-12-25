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
  CreateSessionDto,
  CreateTickDto,
  SessionDetailDto,
  SessionPageDto,
  SessionQueryDto,
  TickDto,
  UpdateSessionDto,
  UpdateTickDto,
} from './sessions.dto.js';
import { SessionsService } from './sessions.service.js';

@ApiTags('sessions')
@ApiCookieAuth()
@Controller('sessions')
export class SessionsController {
  constructor(@Inject(SessionsService) private readonly sessions: SessionsService) {}

  /** Your sessions, newest first, with per-session totals. */
  @Get()
  list(@CurrentUser() user: User, @Query() q: SessionQueryDto): Promise<SessionPageDto> {
    return this.sessions.list(user, q);
  }

  @Post()
  @ApiUnprocessableEntityResponse({
    type: ErrorDto,
    description: 'Future date or archived location',
  })
  create(@CurrentUser() user: User, @Body() dto: CreateSessionDto): Promise<SessionDetailDto> {
    return this.sessions.create(user, dto);
  }

  /** A session with all of its ticks. */
  @Get(':id')
  @ApiNotFoundResponse({ type: ErrorDto })
  get(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<SessionDetailDto> {
    return this.sessions.detail(user, id);
  }

  /** Re-dating a session replays the style of every climb ticked in it. */
  @Patch(':id')
  @ApiConflictResponse({ type: ErrorDto, description: 'Location locked by ticks' })
  update(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateSessionDto,
  ): Promise<SessionDetailDto> {
    return this.sessions.update(user, id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiNoContentResponse()
  @ApiNotFoundResponse({ type: ErrorDto })
  async remove(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    await this.sessions.remove(user, id);
  }

  /** Ticks a climb in this session (existing `climbId`, or `newClimb` to create it). */
  @Post(':id/ticks')
  @ApiConflictResponse({ type: ErrorDto, description: 'Already ticked here, or climb retired' })
  @ApiUnprocessableEntityResponse({ type: ErrorDto, description: 'Climb at another location' })
  addTick(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateTickDto,
  ): Promise<TickDto> {
    return this.sessions.addTick(user, id, dto);
  }
}

@ApiTags('ticks')
@ApiCookieAuth()
@Controller('ticks')
export class TicksController {
  constructor(@Inject(SessionsService) private readonly sessions: SessionsService) {}

  /** Edits a tick; the climb's history is replayed so later styles stay correct. */
  @Patch(':id')
  @ApiNotFoundResponse({ type: ErrorDto })
  update(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateTickDto,
  ): Promise<TickDto> {
    return this.sessions.updateTick(user, id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiNoContentResponse()
  @ApiNotFoundResponse({ type: ErrorDto })
  async remove(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    await this.sessions.removeTick(user, id);
  }
}
