import { Injectable, UnprocessableEntityException, Inject } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { ClimbsService } from '../climbs/climbs.service.js';
import { mapDomainError } from '../common/errors.js';
import { gradeView, preferredScale } from '../common/grade-view.js';
import type { User } from '../database/entities.js';
import type { TickStyle } from '../domain/ascent.js';
import { addDays, todayIn } from '../domain/dates.js';
import {
  disciplineOfScale,
  DISCIPLINES,
  gradeIndex,
  gradeRank,
  type Discipline,
  type GradeScale,
} from '../domain/grades.js';
import { buildPyramid } from '../domain/pyramid.js';
import { weeklyStreak, weeklyVolume } from '../domain/streak.js';
import { SessionsService } from '../sessions/sessions.service.js';
import type { BestSendDto, OverviewDto, PyramidDto, PyramidQueryDto } from './stats.dto.js';

const WEEKS = 12;

@Injectable()
export class StatsService {
  constructor(
    @InjectDataSource() private readonly db: DataSource,
    @Inject(ClimbsService) private readonly climbs: ClimbsService,
    @Inject(SessionsService) private readonly sessions: SessionsService,
  ) {}

  private async best(
    user: User,
    discipline: Discipline,
    extra: string,
    params: unknown[] = [],
  ): Promise<BestSendDto | null> {
    const [row] = await this.db.query(
      `SELECT id, name, grade_label, grade_scale, grade_index, discipline, sent_on, send_style
         FROM climbs
        WHERE user_id = $1 AND discipline = $2 AND status = 'SENT' ${extra}
        ORDER BY grade_index DESC, sent_on DESC
        LIMIT 1`,
      [user.id, discipline, ...params],
    );
    if (!row) return null;
    return {
      climbId: row.id,
      name: row.name,
      grade: gradeView(
        {
          gradeLabel: row.grade_label,
          gradeScale: row.grade_scale,
          gradeIndex: row.grade_index,
          discipline: row.discipline,
        },
        user,
      ),
      sentOn: row.sent_on,
      style: row.send_style as TickStyle,
    };
  }

  async overview(user: User): Promise<OverviewDto> {
    const today = todayIn(user.timezone);
    const windowStart = addDays(today, -7 * WEEKS);

    const dates: Array<{ date: string }> = await this.db.query(
      `SELECT DISTINCT date FROM climbing_sessions WHERE user_id = $1 AND date <= $2`,
      [user.id, today],
    );
    const volumeRows: Array<{ id: string; date: string; tries: number; sends: number }> =
      await this.db.query(
        `SELECT s.id, s.date,
                coalesce(sum(t.tries), 0)::int AS tries,
                count(t.id) FILTER (WHERE t.sent)::int AS sends
           FROM climbing_sessions s LEFT JOIN ticks t ON t.session_id = s.id
          WHERE s.user_id = $1 AND s.date > $2 AND s.date <= $3
          GROUP BY s.id`,
        [user.id, windowStart, today],
      );
    const weeks = weeklyVolume(
      volumeRows.map((r) => ({ date: r.date, tries: r.tries, sends: r.sends, sessionId: r.id })),
      today,
      WEEKS,
    );

    const recentFrom = addDays(today, -90);
    const best = await Promise.all(
      DISCIPLINES.map(async (discipline) => ({
        discipline,
        allTime: await this.best(user, discipline, ''),
        recent: await this.best(user, discipline, 'AND sent_on >= $3', [recentFrom]),
        firstGo: await this.best(user, discipline, `AND send_style IN ('ONSIGHT', 'FLASH')`),
      })),
    );

    const [totals] = await this.db.query(
      `SELECT (SELECT count(*)::int FROM climbing_sessions WHERE user_id = $1) AS sessions,
              (SELECT count(*)::int FROM climbs WHERE user_id = $1) AS climbs,
              (SELECT count(*)::int FROM climbs WHERE user_id = $1 AND status = 'SENT') AS sends,
              (SELECT count(*)::int FROM climbs WHERE user_id = $1 AND status = 'PROJECT') AS projects`,
      [user.id],
    );

    const projects = await this.climbs.list(user, {
      status: 'PROJECT',
      sort: 'recent',
      limit: 5,
      offset: 0,
    });
    const recentSessions = await this.sessions.list(user, { limit: 5, offset: 0 });

    return {
      today,
      streak: weeklyStreak(
        dates.map((d) => d.date),
        today,
      ),
      thisWeek: weeks[weeks.length - 1]!,
      weeks,
      best,
      projects: projects.items,
      recentSessions: recentSessions.items,
      totals,
    };
  }

  async pyramid(user: User, q: PyramidQueryDto): Promise<PyramidDto> {
    const scale: GradeScale = q.scale ?? preferredScale(user, q.discipline);
    if (disciplineOfScale(scale) !== q.discipline) {
      throw new UnprocessableEntityException(
        `${scale} is not a ${q.discipline.toLowerCase()} scale.`,
      );
    }
    let targetRank: number | undefined;
    if (q.target) {
      try {
        targetRank = gradeRank(scale, gradeIndex(scale, q.target));
      } catch (err) {
        mapDomainError(err);
      }
    }
    const today = todayIn(user.timezone);
    const from = q.days > 0 ? addDays(today, -(q.days - 1)) : null;
    const sends: Array<{ grade_index: number; send_style: TickStyle }> = await this.db.query(
      `SELECT grade_index, send_style FROM climbs
        WHERE user_id = $1 AND discipline = $2 AND status = 'SENT'
          AND ($3::date IS NULL OR sent_on >= $3::date)`,
      [user.id, q.discipline, from],
    );
    const pyramid = buildPyramid(
      scale,
      sends.map((s) => ({ gradeIndex: s.grade_index, style: s.send_style })),
      targetRank,
    );
    return { discipline: q.discipline, days: q.days, from, ...pyramid };
  }
}
