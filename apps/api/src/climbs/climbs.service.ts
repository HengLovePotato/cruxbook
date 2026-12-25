import {
  ConflictException,
  Injectable,
  UnprocessableEntityException,
  Inject,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, type EntityManager } from 'typeorm';
import { mapDomainError, notFound } from '../common/errors.js';
import { gradeView } from '../common/grade-view.js';
import type { Page } from '../common/pagination.js';
import { Climb, Location, Tick, type User } from '../database/entities.js';
import { assertCanApply } from '../domain/ascent.js';
import {
  disciplineOfScale,
  gradeIndex,
  normaliseGrade,
  type Discipline,
  type GradeScale,
} from '../domain/grades.js';
import { AscentService } from './ascent.service.js';
import type {
  ClimbDetailDto,
  ClimbDto,
  ClimbQueryDto,
  CreateClimbDto,
  NewClimbDto,
  UpdateClimbDto,
} from './climbs.dto.js';

/** Validates a grade against its scale and discipline; returns the stored grade columns. */
export function parseGrade(discipline: Discipline, scale: GradeScale, grade: string) {
  if (disciplineOfScale(scale) !== discipline) {
    throw new UnprocessableEntityException(
      `${scale} is not a ${discipline.toLowerCase()} scale. Use ${
        discipline === 'BOULDER' ? 'V or FONT' : 'YDS or FRENCH'
      }.`,
    );
  }
  try {
    return {
      gradeScale: scale,
      gradeLabel: normaliseGrade(scale, grade),
      gradeIndex: gradeIndex(scale, grade),
    };
  } catch (err) {
    mapDomainError(err);
  }
}

const LAST_TICKED = `(SELECT max(s.date) FROM ticks t JOIN climbing_sessions s ON s.id = t.session_id WHERE t.climb_id = c.id)`;

@Injectable()
export class ClimbsService {
  constructor(
    @InjectDataSource() private readonly db: DataSource,
    @Inject(AscentService) private readonly ascent: AscentService,
  ) {}

  toDto(climb: Climb, user: User, lastTickedOn: string | null): ClimbDto {
    return {
      id: climb.id,
      name: climb.name,
      discipline: climb.discipline,
      grade: gradeView(climb, user),
      sector: climb.sector,
      notes: climb.notes,
      status: climb.status,
      sendStyle: climb.sendStyle,
      sentOn: climb.sentOn,
      triesToSend: climb.triesToSend,
      sessionsToSend: climb.sessionsToSend,
      totalTries: climb.totalTries,
      repeats: climb.repeats,
      retiredAt: climb.retiredAt,
      location: { id: climb.location!.id, name: climb.location!.name, kind: climb.location!.kind },
      lastTickedOn,
      createdAt: climb.createdAt,
    };
  }

  private baseQuery(user: User, m: EntityManager = this.db.manager) {
    return m
      .getRepository(Climb)
      .createQueryBuilder('c')
      .innerJoinAndSelect('c.location', 'l')
      .addSelect(LAST_TICKED, 'last_ticked_on')
      .where('c.user_id = :userId', { userId: user.id });
  }

  async list(user: User, q: ClimbQueryDto): Promise<Page<ClimbDto>> {
    const qb = this.baseQuery(user);
    if (q.discipline) qb.andWhere('c.discipline = :d', { d: q.discipline });
    if (q.status) qb.andWhere('c.status = :s', { s: q.status });
    if (q.locationId) qb.andWhere('c.location_id = :loc', { loc: q.locationId });
    if (q.q) {
      qb.andWhere(`(c.name ILIKE :q OR coalesce(c.sector, '') ILIKE :q)`, {
        q: `%${q.q.replace(/[\\%_]/g, (ch) => `\\${ch}`)}%`,
      });
    }
    const total = await qb.getCount();
    switch (q.sort ?? 'recent') {
      case 'grade':
        qb.orderBy('c.discipline').addOrderBy('c.grade_index', 'DESC').addOrderBy('c.name');
        break;
      case 'name':
        qb.orderBy('lower(c.name)').addOrderBy('c.id');
        break;
      default:
        qb.orderBy('last_ticked_on', 'DESC', 'NULLS LAST').addOrderBy('c.created_at', 'DESC');
    }
    const { entities, raw } = await qb.offset(q.offset).limit(q.limit).getRawAndEntities();
    const lastById = new Map(raw.map((r) => [r.c_id as string, r.last_ticked_on as string | null]));
    return {
      items: entities.map((c) => this.toDto(c, user, lastById.get(c.id) ?? null)),
      total,
      limit: q.limit,
      offset: q.offset,
    };
  }

  /** Loads a climb owned by the user (optionally locking it), or 404. */
  async get(user: User, id: string, m: EntityManager = this.db.manager): Promise<Climb> {
    const climb = await m.getRepository(Climb).findOne({
      where: { id, userId: user.id },
      relations: { location: true },
    });
    if (!climb) throw notFound('Climb');
    return climb;
  }

  async detail(user: User, id: string): Promise<ClimbDetailDto> {
    const { entities, raw } = await this.baseQuery(user)
      .andWhere('c.id = :id', { id })
      .getRawAndEntities();
    const climb = entities[0];
    if (!climb) throw notFound('Climb');
    const ticks: Array<Record<string, unknown>> = await this.db.query(
      `SELECT t.id, t.session_id, s.date, t.tries, t.sent, t.had_beta, t.style, t.notes
         FROM ticks t JOIN climbing_sessions s ON s.id = t.session_id
        WHERE t.climb_id = $1
        ORDER BY s.date, s.created_at, t.created_at, t.id`,
      [id],
    );
    return {
      ...this.toDto(climb, user, raw[0]?.last_ticked_on ?? null),
      ticks: ticks.map((t) => ({
        id: t.id as string,
        sessionId: t.session_id as string,
        date: t.date as string,
        tries: t.tries as number,
        sent: t.sent as boolean,
        hadBeta: t.had_beta as boolean,
        style: t.style as ClimbDetailDto['ticks'][number]['style'],
        notes: t.notes as string | null,
      })),
    };
  }

  private async ownedLocation(m: EntityManager, user: User, locationId: string) {
    const loc = await m.getRepository(Location).findOneBy({ id: locationId, userId: user.id });
    if (!loc) throw notFound('Location');
    if (loc.archived) {
      throw new UnprocessableEntityException('That location is archived. Unarchive it first.');
    }
    return loc;
  }

  /** Inserts a climb inside an existing transaction (also used for inline creation on ticks). */
  async insert(m: EntityManager, user: User, locationId: string, dto: NewClimbDto): Promise<Climb> {
    await this.ownedLocation(m, user, locationId);
    const grade = parseGrade(dto.discipline, dto.gradeScale, dto.grade);
    const repo = m.getRepository(Climb);
    return repo.save(
      repo.create({
        userId: user.id,
        locationId,
        name: dto.name,
        discipline: dto.discipline,
        ...grade,
        sector: dto.sector ?? null,
        notes: dto.notes ?? null,
      }),
    );
  }

  async create(user: User, dto: CreateClimbDto): Promise<ClimbDetailDto> {
    const climb = await this.db.transaction((m) => this.insert(m, user, dto.locationId, dto));
    return this.detail(user, climb.id);
  }

  async update(user: User, id: string, dto: UpdateClimbDto): Promise<ClimbDetailDto> {
    await this.db.transaction(async (m) => {
      const [climb] = [...(await this.ascent.lockClimbs(m, [id])).values()];
      if (!climb || climb.userId !== user.id) throw notFound('Climb');
      const hasTicks = await m.getRepository(Tick).existsBy({ climbId: id });

      const discipline = dto.discipline ?? climb.discipline;
      if (dto.discipline && dto.discipline !== climb.discipline && hasTicks) {
        throw new ConflictException('Discipline cannot change once the climb has ticks.');
      }
      if (dto.locationId && dto.locationId !== climb.locationId) {
        if (hasTicks)
          throw new ConflictException('Location cannot change once the climb has ticks.');
        await this.ownedLocation(m, user, dto.locationId);
        climb.locationId = dto.locationId;
      }
      if ((dto.grade === undefined) !== (dto.gradeScale === undefined)) {
        throw new UnprocessableEntityException('Send grade and gradeScale together.');
      }
      if (dto.grade !== undefined && dto.gradeScale !== undefined) {
        Object.assign(climb, parseGrade(discipline, dto.gradeScale, dto.grade));
      } else if (discipline !== climb.discipline) {
        throw new UnprocessableEntityException(
          'Changing discipline needs a new grade and gradeScale.',
        );
      }
      climb.discipline = discipline;
      if (dto.name !== undefined) climb.name = dto.name;
      if (dto.sector !== undefined) climb.sector = dto.sector;
      if (dto.notes !== undefined) climb.notes = dto.notes;
      await m.getRepository(Climb).save(climb);
    });
    return this.detail(user, id);
  }

  async retire(user: User, id: string): Promise<ClimbDetailDto> {
    await this.db.transaction(async (m) => {
      const [climb] = [...(await this.ascent.lockClimbs(m, [id])).values()];
      if (!climb || climb.userId !== user.id) throw notFound('Climb');
      try {
        assertCanApply(climb.status, 'RETIRE');
      } catch (err) {
        mapDomainError(err);
      }
      await m.update(Climb, { id }, { status: 'RETIRED', retiredAt: new Date() });
    });
    return this.detail(user, id);
  }

  async reopen(user: User, id: string): Promise<ClimbDetailDto> {
    await this.db.transaction(async (m) => {
      const [climb] = [...(await this.ascent.lockClimbs(m, [id])).values()];
      if (!climb || climb.userId !== user.id) throw notFound('Climb');
      try {
        assertCanApply(climb.status, 'REOPEN');
      } catch (err) {
        mapDomainError(err);
      }
      // Clear the retirement, then let the replay work out NEW or PROJECT.
      await m.query(
        `UPDATE climbs SET status = CASE WHEN total_tries > 0 THEN 'PROJECT' ELSE 'NEW' END,
                retired_at = NULL WHERE id = $1`,
        [id],
      );
      await this.ascent.recompute(m, [id]);
    });
    return this.detail(user, id);
  }

  /** Deletes a climb and its ticks. */
  async remove(user: User, id: string): Promise<void> {
    const res = await this.db.getRepository(Climb).delete({ id, userId: user.id });
    if (!res.affected) throw notFound('Climb');
  }
}
