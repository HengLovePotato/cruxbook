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
} from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators.js';
import { ErrorDto } from '../common/shared.dto.js';
import type { User } from '../database/entities.js';
import {
  CreateLocationDto,
  LocationDto,
  LocationQueryDto,
  UpdateLocationDto,
} from './locations.dto.js';
import { LocationsService } from './locations.service.js';

@ApiTags('locations')
@ApiCookieAuth()
@Controller('locations')
export class LocationsController {
  constructor(@Inject(LocationsService) private readonly locations: LocationsService) {}

  /** Your gyms and crags, most recently climbed first. */
  @Get()
  list(@CurrentUser() user: User, @Query() q: LocationQueryDto): Promise<LocationDto[]> {
    return this.locations.list(user, q.includeArchived);
  }

  @Post()
  @ApiConflictResponse({ type: ErrorDto, description: 'Name already used' })
  create(@CurrentUser() user: User, @Body() dto: CreateLocationDto): Promise<LocationDto> {
    return this.locations.create(user, dto);
  }

  @Get(':id')
  @ApiNotFoundResponse({ type: ErrorDto })
  get(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string): Promise<LocationDto> {
    return this.locations.getDto(user, id);
  }

  @Patch(':id')
  @ApiNotFoundResponse({ type: ErrorDto })
  @ApiConflictResponse({ type: ErrorDto })
  update(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateLocationDto,
  ): Promise<LocationDto> {
    return this.locations.update(user, id, dto);
  }

  /** Deletes an unused location. Locations with history must be archived instead (409). */
  @Delete(':id')
  @HttpCode(204)
  @ApiNoContentResponse()
  @ApiConflictResponse({ type: ErrorDto, description: 'Location has climbs or sessions' })
  async remove(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    await this.locations.remove(user, id);
  }
}
