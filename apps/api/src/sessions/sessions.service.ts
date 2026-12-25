import {
  ConflictException,
  Injectable,
  UnprocessableEntityException,
  Inject,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, type EntityManager } from 'typeorm';
import { AscentService } from '../climbs/ascent.service.js';
import { ClimbsService } from '../climbs/climbs.service.js';
import { mapDomainError, notFound } from '../common/errors.js';
import { gradeView } from '../common/grade-view.js';
import type { Page } from '../common/pagination.js';
import { Climb, ClimbingSession, Location, Tick, type User } from '../database/entities.js';
import { assertCanApply } from '../domain/ascent.js';
import { todayIn } from '../domain/dates.js';
import type { Discipline, GradeScale } from '../domain/grades.js';
import type {
  CreateSessionDto,
  CreateTickDto,
  SessionDetailDto,
  SessionDto,
  SessionQueryDto,
  TickDto,
  UpdateSessionDto,
  UpdateTickDto,
} from './sessions.dto.js';

/** Per-session aggregates: tick count, tries, sends and the hardest send per discipline. */
const SESSION_SELECT = `
  SELECT s.id, s.date, s.duration_minutes, s.energy, s.notes, s.created_at,
         l.id AS location_id, l.name AS location_name, l.kind AS location_kind,
         count(t.id)::int AS tick_count,
         coalesce(sum(t.tries), 0)::int AS tries,
         count(t.id) FILTER (WHERE t.sent)::int AS sends,
         (SELECT row_to_json(x) FROM (
            SELECT c.grade_label, c.grade_scale, c.grade_index, c.discipline
              FROM ticks t2 JOIN climbs c ON c.id = t2.climb_id
             WHERE t2.session_id = s.id AND t2.sent AND c.discipline = 'BOULDER'
             ORDER BY c.grade_index DESC LIMIT 1) x) AS hardest_boulder,
         (SELECT row_to_json(x) FROM (
            SELECT c.grade_label, c.grade_scale, c.grade_index, c.discipline
              FROM ticks t2 JOIN climbs c ON c.id = t2.climb_id
             WHERE t2.session_id = s.id AND t2.sent AND c.discipline = 'ROUTE'
             ORDER BY c.grade_index DESC LIMIT 1) x) AS hardest_route
    FROM climbing_sessions s
    JOIN locations l ON l.id = s.location_id
    LEFT JOIN ticks t ON t.session_id = s.id`;

type HardestRow = {
  grade_label: string;
  grade_scale: GradeScale;
  grade_index: number;
  discipline: Discipline;
} | null;

@Injectable()
export class SessionsService {
  constructor(
    @InjectDataSource() private readonly db: DataSource,
    @Inject(AscentService) private readonly ascent: AscentService,
    @Inject(ClimbsService) private readonly climbs: ClimbsService,
  ) {}

  private rowToDto(r: Record<string, unknown>, user: User): SessionDto {
    const hardest = (h: HardestRow) =>
      h
        ? gradeView(
            {
              gradeLabel: h.grade_label,
              gradeScale: h.grade_scale,
              gradeIndex: h.grade_index,
              discipline: h.discipline,
            },
            user,
          )
        : null;
    return {
      id: r.id as string,
      date: r.date as string,
      location: {
        id: r.location_id as string,
        name: r.location_name as string,
        kind: r.location_kind as Location['kind'],
      },
      durationMinutes: r.duration_minutes as number | null,
      energy: r.energy as number | null,
      notes: r.notes as string | null,
      tickCount: r.tick_count as number,
      tries: r.tries as number,
      sends: r.sends as number,
      hardestBoulder: hardest(r.hardest_boulder as HardestRow),
      hardestRoute: hardest(r.hardest_route as HardestRow),
      createdAt: r.created_at as Date,
    };
  }

  async list(user: User, q: SessionQueryDto): Promise<Page<SessionDto>> {
    const where = ['s.user_id = $1'];
    const params: unknown[] = [user.id];
    if (q.from) where.push(`s.date >= $${params.push(q.from)}`);
    if (q.to) where.push(`s.date <= $${params.push(q.to)}`);
    if (q.locationId) where.push(`s.location_id = $${params.push(q.locationId)}`);
    const whereSql = where.join(' AND ');
    const [{ total }] = await this.db.query(
      `SELECT count(*)::int AS total FROM climbing_sessions s WHERE ${whereSql}`,
      params,
    );
    const rows = await this.db.query(
      `${SESSION_SELECT} WHERE ${whereSql}
       GROUP BY s.id, l.id
       ORDER BY s.date DESC, s.created_at DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, q.limit, q.offset],
    );
    return {
      items: rows.map((r: Record<string, unknown>) => this.rowToDto(r, user)),
      total,
      limit: q.limit,
      offset: q.offset,
    };
  }

  private async getOwned(m: EntityManager, user: User, id: string): Promise<ClimbingSession> {
    const s = await m.getRepository(ClimbingSession).findOneBy({ id, userId: user.id });
    if (!s) throw notFound('Session');
    return s;
  }

  async detail(user: User, id: string): Promise<SessionDetailDto> {
    const [row] = await this.db.query(
      `${SESSION_SELECT} WHERE s.id = $1 AND s.user_id = $2 GROUP BY s.id, l.id`,
      [id, user.id],
    );
    if (!row) throw notFound('Session');
    const ticks = await this.ticksOf(user, { sessionId: id });
    return { ...this.rowToDto(row, user), ticks };
  }

  private async ticksOf(
    user: User,
    by: { sessionId?: string; tickId?: string },
  ): Promise<TickDto[]> {
    const qb = this.db
      .getRepository(Tick)
      .createQueryBuilder('t')
      .innerJoinAndSelect('t.climb', 'c')
      .where('t.user_id = :userId', { userId: user.id })
      .orderBy('t.created_at')
      .addOrderBy('t.id');
    if (by.sessionId) qb.andWhere('t.session_id = :sid', { sid: by.sessionId });
    if (by.tickId) qb.andWhere('t.id = :tid', { tid: by.tickId });
    const ticks = await qb.getMany();
    return ticks.map((t) => this.tickDto(t, t.climb!, user));
  }

  private tickDto(t: Tick, c: Climb, user: User): TickDto {
    return {
      id: t.id,
      sessionId: t.sessionId,
      climb: {
        id: c.id,
        name: c.name,
        discipline: c.discipline,
        grade: gradeView(c, user),
        sector: c.sector,
        status: c.status,
      },
      tries: t.tries,
      sent: t.sent,
      hadBeta: t.hadBeta,
      style: t.style,
      notes: t.notes,
      createdAt: t.createdAt,
    };
  }

  private assertNotFuture(user: User, date: string) {
    if (date > todayIn(user.timezone)) {
      throw new UnprocessableEntityException(
        `A session cannot be in the future (today is ${todayIn(user.timezone)} in ${user.timezone}).`,
      );
    }
  }

  private async usableLocation(m: EntityManager, user: User, id: string) {
    const loc = await m.getRepository(Location).findOneBy({ id, userId: user.id });
    if (!loc) throw notFound('Location');
    if (loc.archived) {
      throw new UnprocessableEntityException('That location is archived. Unarchive it first.');
    }
    return loc;
  }

  async create(user: User, dto: CreateSessionDto): Promise<SessionDetailDto> {
    this.assertNotFuture(user, dto.date);
    const id = await this.db.transaction(async (m) => {
      await this.usableLocation(m, user, dto.locationId);
      const repo = m.getRepository(ClimbingSession);
      const saved = await repo.save(
        repo.create({
          userId: user.id,
          locationId: dto.locationId,
          date: dto.date,
          durationMinutes: dto.durationMinutes ?? null,
          energy: dto.energy ?? null,
          notes: dto.notes ?? null,
        }),
      );
      return saved.id;
    });
    return this.detail(user, id);
  }

  /**
   * Updates a session. Changing the date re-orders it among the climbs' histories, so every
   * climb ticked in it is replayed. Changing the location is refused once it has ticks.
   */
  async update(user: User, id: string, dto: UpdateSessionDto): Promise<SessionDetailDto> {
    if (dto.date) this.assertNotFuture(user, dto.date);
    await this.db.transaction(async (m) => {
      const session = await this.getOwned(m, user, id);
      const climbIds = (
        await m.getRepository(Tick).find({ where: { sessionId: id }, select: { climbId: true } })
      ).map((t) => t.climbId);
      // Lock the affected climbs first so concurrent tick writes wait for this replay.
      await this.ascent.lockClimbs(m, climbIds);

      if (dto.locationId && dto.locationId !== session.locationId) {
        if (climbIds.length > 0) {
          throw new ConflictException(
            'This session already has ticks at its location. Delete them before moving it.',
          );
        }
        await this.usableLocation(m, user, dto.locationId);
        session.locationId = dto.locationId;
      }
      const redated = dto.date !== undefined && dto.date !== session.date;
      if (dto.date !== undefined) session.date = dto.date;
      if (dto.durationMinutes !== undefined) session.durationMinutes = dto.durationMinutes;
      if (dto.energy !== undefined) session.energy = dto.energy;
      if (dto.notes !== undefined) session.notes = dto.notes;
      await m.getRepository(ClimbingSession).save(session);
      if (redated) await this.ascent.recompute(m, climbIds);
    });
    return this.detail(user, id);
  }

  /** Deletes a session and its ticks, then replays the climbs that were ticked in it. */
  async remove(user: User, id: string): Promise<void> {
    await this.db.transaction(async (m) => {
      await this.getOwned(m, user, id);
      const climbIds = (
        await m.getRepository(Tick).find({ where: { sessionId: id }, select: { climbId: true } })
      ).map((t) => t.climbId);
      await this.ascent.lockClimbs(m, climbIds);
      await m.getRepository(ClimbingSession).delete({ id });
      await this.ascent.recompute(m, climbIds);
    });
  }

  /**
   * Logs a tick. The climb is either an existing climb at the session's location or created
   * inline from `newClimb`. Runs in one transaction: lock the climb, check the state machine,
   * insert, replay the climb's history.
   */
  async addTick(user: User, sessionId: string, dto: CreateTickDto): Promise<TickDto> {
    if (Boolean(dto.climbId) === Boolean(dto.newClimb)) {
      throw new UnprocessableEntityException('Send either climbId or newClimb (not both).');
    }
    const tickId = await this.db.transaction(async (m) => {
      const session = await this.getOwned(m, user, sessionId);
      let climbId: string;
      if (dto.newClimb) {
        climbId = (await this.climbs.insert(m, user, session.locationId, dto.newClimb)).id;
      } else {
        climbId = dto.climbId!;
      }
      const climb = (await this.ascent.lockClimbs(m, [climbId])).get(climbId);
      if (!climb || climb.userId !== user.id) throw notFound('Climb');
      if (climb.locationId !== session.locationId) {
        throw new UnprocessableEntityException(
          'That climb is at a different location from this session.',
        );
      }
      try {
        assertCanApply(climb.status, 'TICK');
      } catch (err) {
        mapDomainError(err);
      }
      const exists = await m.getRepository(Tick).existsBy({ sessionId, climbId });
      if (exists) {
        throw new ConflictException(
          'This climb is already ticked in this session. Edit that tick instead.',
        );
      }
      const repo = m.getRepository(Tick);
      const tick = await repo.save(
        repo.create({
          userId: user.id,
          sessionId,
          climbId,
          tries: dto.tries,
          sent: dto.sent,
          hadBeta: dto.hadBeta ?? false,
          // Provisional style; the replay below sets the real one.
          style: dto.sent ? 'REDPOINT' : 'ATTEMPT',
          notes: dto.notes ?? null,
        }),
      );
      await this.ascent.recompute(m, [climbId]);
      return tick.id;
    });
    const [dtoOut] = await this.ticksOf(user, { tickId });
    return dtoOut!;
  }

  private async ownedTick(m: EntityManager, user: User, id: string): Promise<Tick> {
    const tick = await m.getRepository(Tick).findOneBy({ id, userId: user.id });
    if (!tick) throw notFound('Tick');
    return tick;
  }

  async updateTick(user: User, id: string, dto: UpdateTickDto): Promise<TickDto> {
    await this.db.transaction(async (m) => {
      const { climbId } = await this.ownedTick(m, user, id);
      await this.ascent.lockClimbs(m, [climbId]);
      const tick = await this.ownedTick(m, user, id); // re-read under the lock
      if (dto.tries !== undefined) tick.tries = dto.tries;
      if (dto.sent !== undefined) {
        tick.sent = dto.sent;
        tick.style = dto.sent ? 'REDPOINT' : 'ATTEMPT';
      }
      if (dto.hadBeta !== undefined) tick.hadBeta = dto.hadBeta;
      if (dto.notes !== undefined) tick.notes = dto.notes;
      await m.getRepository(Tick).save(tick);
      await this.ascent.recompute(m, [climbId]);
    });
    const [out] = await this.ticksOf(user, { tickId: id });
    return out!;
  }

  async removeTick(user: User, id: string): Promise<void> {
    await this.db.transaction(async (m) => {
      const { climbId } = await this.ownedTick(m, user, id);
      await this.ascent.lockClimbs(m, [climbId]);
      await m.getRepository(Tick).delete({ id });
      await this.ascent.recompute(m, [climbId]);
    });
  }
}
