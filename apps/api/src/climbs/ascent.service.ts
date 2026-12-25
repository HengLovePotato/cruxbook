import { Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import { Climb, Tick } from '../database/entities.js';
import { replayClimb, resolveStatus, type ReplayTick, type TickStyle } from '../domain/ascent.js';

/**
 * Keeps derived ascent data consistent. Every write that can change a climb's tick history
 * (create, edit or delete a tick, re-date or delete a session) calls `recompute` inside the same
 * transaction. It locks each climb row (SELECT … FOR UPDATE), replays all of that climb's ticks
 * in chronological order and stores the resulting tick styles and climb summary.
 *
 * Climbs are always locked in ascending id order so two transactions touching the same climbs
 * cannot deadlock.
 */
@Injectable()
export class AscentService {
  /** Locks climbs for the rest of the transaction; returns them keyed by id. */
  async lockClimbs(m: EntityManager, climbIds: readonly string[]): Promise<Map<string, Climb>> {
    const ids = [...new Set(climbIds)].sort();
    const locked = new Map<string, Climb>();
    for (const id of ids) {
      const climb = await m
        .getRepository(Climb)
        .createQueryBuilder('c')
        .setLock('pessimistic_write')
        .where('c.id = :id', { id })
        .getOne();
      if (climb) locked.set(id, climb);
    }
    return locked;
  }

  async recompute(m: EntityManager, climbIds: readonly string[]): Promise<void> {
    const climbs = await this.lockClimbs(m, climbIds);
    for (const climb of climbs.values()) {
      const rows: Array<{
        id: string;
        tries: number;
        sent: boolean;
        had_beta: boolean;
        style: TickStyle;
        created_at: Date;
        date: string;
        session_created_at: Date;
      }> = await m.query(
        `SELECT t.id, t.tries, t.sent, t.had_beta, t.style, t.created_at,
                s.date, s.created_at AS session_created_at
           FROM ticks t
           JOIN climbing_sessions s ON s.id = t.session_id
          WHERE t.climb_id = $1`,
        [climb.id],
      );
      const ticks: ReplayTick[] = rows.map((r) => ({
        id: r.id,
        date: r.date,
        sessionCreatedAt: r.session_created_at,
        createdAt: r.created_at,
        tries: r.tries,
        sent: r.sent,
        hadBeta: r.had_beta,
      }));
      const { styles, summary } = replayClimb(climb.discipline, ticks);

      for (const r of rows) {
        const style = styles.get(r.id)!;
        if (style !== r.style) await m.update(Tick, { id: r.id }, { style });
      }

      const status = resolveStatus(climb.retiredAt !== null, summary);
      await m.update(
        Climb,
        { id: climb.id },
        {
          status,
          sendStyle: summary.sendStyle,
          sentOn: summary.sentOn,
          triesToSend: summary.triesToSend,
          sessionsToSend: summary.sessionsToSend,
          totalTries: summary.totalTries,
          repeats: summary.repeats,
          retiredAt: status === 'RETIRED' ? climb.retiredAt : null,
        },
      );
    }
  }
}
