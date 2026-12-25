import { describe, expect, it } from 'vitest';
import {
  assertCanApply,
  replayClimb,
  resolveStatus,
  styleFor,
  TransitionError,
  type ReplayTick,
} from './ascent.js';

let n = 0;
function tick(date: string, tries: number, sent: boolean, extra: Partial<ReplayTick> = {}) {
  n += 1;
  const created = new Date(Date.UTC(2026, 0, 1, 0, 0, n));
  return {
    id: `t${String(n).padStart(3, '0')}`,
    date,
    sessionCreatedAt: created,
    createdAt: created,
    tries,
    sent,
    hadBeta: false,
    ...extra,
  } satisfies ReplayTick;
}

describe('styleFor', () => {
  it('labels a first-try route send without beta as an onsight', () => {
    expect(styleFor('ROUTE', { tries: 1, sent: true, hadBeta: false }, 0, false)).toBe('ONSIGHT');
  });
  it('labels a first-try send with beta as a flash', () => {
    expect(styleFor('ROUTE', { tries: 1, sent: true, hadBeta: true }, 0, false)).toBe('FLASH');
  });
  it('treats every first-go boulder send as a flash', () => {
    expect(styleFor('BOULDER', { tries: 1, sent: true, hadBeta: false }, 0, false)).toBe('FLASH');
  });
  it('labels a send after earlier tries as a redpoint', () => {
    expect(styleFor('ROUTE', { tries: 1, sent: true, hadBeta: false }, 3, false)).toBe(
      'REDPOINT',
    );
    expect(styleFor('BOULDER', { tries: 4, sent: true, hadBeta: false }, 0, false)).toBe(
      'REDPOINT',
    );
  });
  it('labels later sends as repeats and failures as attempts', () => {
    expect(styleFor('ROUTE', { tries: 1, sent: true, hadBeta: false }, 5, true)).toBe('REPEAT');
    expect(styleFor('ROUTE', { tries: 3, sent: false, hadBeta: false }, 0, false)).toBe(
      'ATTEMPT',
    );
  });
});

describe('replayClimb', () => {
  it('summarises a climb with no ticks as NEW', () => {
    const r = replayClimb('BOULDER', []);
    expect(r.summary).toMatchObject({ status: 'NEW', sendStyle: null, totalTries: 0 });
  });

  it('tracks a project through to its redpoint and repeats', () => {
    const a = tick('2026-03-01', 4, false);
    const b = tick('2026-03-05', 3, false);
    const c = tick('2026-03-09', 2, true);
    const d = tick('2026-03-20', 1, true);
    const r = replayClimb('ROUTE', [d, b, c, a]); // order of input does not matter
    expect([...r.styles.entries()]).toEqual([
      [a.id, 'ATTEMPT'],
      [b.id, 'ATTEMPT'],
      [c.id, 'REDPOINT'],
      [d.id, 'REPEAT'],
    ]);
    expect(r.summary).toEqual({
      status: 'SENT',
      sendStyle: 'REDPOINT',
      sentOn: '2026-03-09',
      triesToSend: 9,
      sessionsToSend: 3,
      totalTries: 10,
      repeats: 1,
    });
  });

  it('re-labels later ticks when an earlier one is removed', () => {
    const a = tick('2026-03-01', 2, false);
    const b = tick('2026-03-02', 1, true);
    expect(replayClimb('ROUTE', [a, b]).styles.get(b.id)).toBe('REDPOINT');
    // Without the failed attempt the same send is a first-go onsight.
    expect(replayClimb('ROUTE', [b]).styles.get(b.id)).toBe('ONSIGHT');
  });

  it('orders same-day ticks by session then tick creation', () => {
    const base = new Date('2026-05-01T10:00:00Z');
    const later = new Date('2026-05-01T18:00:00Z');
    const evening = tick('2026-05-01', 1, true, { sessionCreatedAt: later, createdAt: later });
    const morning = tick('2026-05-01', 1, false, { sessionCreatedAt: base, createdAt: base });
    const r = replayClimb('BOULDER', [evening, morning]);
    expect(r.styles.get(morning.id)).toBe('ATTEMPT');
    expect(r.styles.get(evening.id)).toBe('REDPOINT');
    expect(r.summary.sessionsToSend).toBe(2);
  });

  it('keeps a climb with only attempts as a PROJECT', () => {
    const r = replayClimb('BOULDER', [tick('2026-01-02', 6, false)]);
    expect(r.summary).toMatchObject({ status: 'PROJECT', triesToSend: 6, sessionsToSend: 1 });
  });
});

describe('climb state machine', () => {
  it('blocks ticks on retired climbs', () => {
    expect(() => assertCanApply('RETIRED', 'TICK')).toThrow(TransitionError);
    expect(() => assertCanApply('PROJECT', 'TICK')).not.toThrow();
  });
  it('only retires unsent, unretired climbs', () => {
    expect(() => assertCanApply('PROJECT', 'RETIRE')).not.toThrow();
    expect(() => assertCanApply('NEW', 'RETIRE')).not.toThrow();
    expect(() => assertCanApply('SENT', 'RETIRE')).toThrow(/cannot be retired/);
    expect(() => assertCanApply('RETIRED', 'RETIRE')).toThrow(/already retired/);
  });
  it('only reopens retired climbs', () => {
    expect(() => assertCanApply('RETIRED', 'REOPEN')).not.toThrow();
    expect(() => assertCanApply('PROJECT', 'REOPEN')).toThrow(TransitionError);
  });
  it('lets a send override a retirement', () => {
    const sent = replayClimb('ROUTE', [tick('2026-01-01', 1, true)]).summary;
    const project = replayClimb('ROUTE', [tick('2026-01-01', 3, false)]).summary;
    expect(resolveStatus(true, sent)).toBe('SENT');
    expect(resolveStatus(true, project)).toBe('RETIRED');
    expect(resolveStatus(false, project)).toBe('PROJECT');
  });
});
