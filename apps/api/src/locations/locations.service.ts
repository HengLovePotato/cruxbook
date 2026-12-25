import { ConflictException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { notFound } from '../common/errors.js';
import { Location, type User } from '../database/entities.js';
import type { CreateLocationDto, LocationDto, UpdateLocationDto } from './locations.dto.js';

@Injectable()
export class LocationsService {
  constructor(@InjectRepository(Location) private readonly repo: Repository<Location>) {}

  private async assertNameFree(userId: string, name: string, exceptId?: string) {
    const clash = await this.repo
      .createQueryBuilder('l')
      .where('l.user_id = :userId AND lower(l.name) = lower(:name)', { userId, name })
      .andWhere(exceptId ? 'l.id <> :exceptId' : 'TRUE', { exceptId })
      .getExists();
    if (clash) throw new ConflictException(`You already have a location called "${name}"`);
  }

  async list(user: User, includeArchived = false, onlyId?: string): Promise<LocationDto[]> {
    const rows = await this.repo.query(
      `SELECT l.*,
              (SELECT count(*)::int FROM climbs c WHERE c.location_id = l.id) AS climb_count,
              (SELECT count(*)::int FROM climbing_sessions s WHERE s.location_id = l.id) AS session_count,
              (SELECT max(s.date) FROM climbing_sessions s WHERE s.location_id = l.id) AS last_session_on
         FROM locations l
        WHERE l.user_id = $1 AND ($2 OR NOT l.archived) AND ($3::uuid IS NULL OR l.id = $3)
        ORDER BY l.archived, last_session_on DESC NULLS LAST, lower(l.name)`,
      [user.id, includeArchived, onlyId ?? null],
    );
    return rows.map(
      (r: Record<string, unknown>): LocationDto => ({
        id: r.id as string,
        name: r.name as string,
        kind: r.kind as Location['kind'],
        area: r.area as string | null,
        notes: r.notes as string | null,
        archived: r.archived as boolean,
        climbCount: r.climb_count as number,
        sessionCount: r.session_count as number,
        lastSessionOn: (r.last_session_on as string | null) ?? null,
        createdAt: r.created_at as Date,
      }),
    );
  }

  /** Loads a location owned by the user, or 404 (never reveals other users' rows). */
  async get(user: User, id: string): Promise<Location> {
    const loc = await this.repo.findOneBy({ id, userId: user.id });
    if (!loc) throw notFound('Location');
    return loc;
  }

  async getDto(user: User, id: string): Promise<LocationDto> {
    const [dto] = await this.list(user, true, id);
    if (!dto) throw notFound('Location');
    return dto;
  }

  async create(user: User, dto: CreateLocationDto): Promise<LocationDto> {
    await this.assertNameFree(user.id, dto.name);
    const loc = await this.repo.save(
      this.repo.create({
        userId: user.id,
        name: dto.name,
        kind: dto.kind,
        area: dto.area ?? null,
        notes: dto.notes ?? null,
      }),
    );
    return this.getDto(user, loc.id);
  }

  async update(user: User, id: string, dto: UpdateLocationDto): Promise<LocationDto> {
    const loc = await this.get(user, id);
    if (dto.name !== undefined) await this.assertNameFree(user.id, dto.name, id);
    Object.assign(loc, dto);
    await this.repo.save(loc);
    return this.getDto(user, id);
  }

  async remove(user: User, id: string): Promise<void> {
    await this.get(user, id);
    const used = await this.repo.query(
      `SELECT EXISTS (SELECT 1 FROM climbs WHERE location_id = $1)
           OR EXISTS (SELECT 1 FROM climbing_sessions WHERE location_id = $1) AS used`,
      [id],
    );
    if (used[0]?.used) {
      throw new ConflictException(
        'This location has climbs or sessions. Archive it instead to keep your history.',
      );
    }
    await this.repo.delete({ id, userId: user.id });
  }
}
