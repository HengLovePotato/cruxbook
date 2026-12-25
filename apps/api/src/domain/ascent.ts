/**
 * Ascent styles and the climb state machine.
 *
 * A tick records what happened on one climb in one session: how many tries, whether it was sent
 * and whether the climber had beta (had watched or been told the moves) before the first try.
 * The style of every tick is *derived* by replaying all ticks of the climb in chronological
 * order, so editing or deleting an earlier tick (or moving a session to another date) re-labels
 * every later one correctly:
 *
 * - first-ever try, sent, no beta  → ONSIGHT (routes) or FLASH (boulders: first-go is a flash)
 * - first-ever try, sent, had beta → FLASH
 * - first send after earlier tries → REDPOINT (shown as "Send" for boulders)
 * - any send after the first       → REPEAT
 * - not sent                       → ATTEMPT
 */
import type { Discipline } from './grades.js';

export const TICK_STYLES = ['ONSIGHT', 'FLASH', 'REDPOINT', 'REPEAT', 'ATTEMPT'] as const;
export type TickStyle = (typeof TICK_STYLES)[number];

/** Styles that count as the first clean ascent of a climb. */
export const FIRST_SEND_STYLES: readonly TickStyle[] = ['ONSIGHT', 'FLASH', 'REDPOINT'];

export const CLIMB_STATUSES = ['NEW', 'PROJECT', 'SENT', 'RETIRED'] as const;
export type ClimbStatus = (typeof CLIMB_STATUSES)[number];

export interface ReplayTick {
  id: string;
  /** Session date, YYYY-MM-DD. */
  date: string;
  /** Tie-breakers for ticks on the same date: session creation, then tick creation. */
  sessionCreatedAt: Date;
  createdAt: Date;
  tries: number;
  sent: boolean;
  hadBeta: boolean;
}

export interface ClimbSummary {
  status: Exclude<ClimbStatus, 'RETIRED'>;
  /** Style of the first send, or null while unsent. */
  sendStyle: TickStyle | null;
  sentOn: string | null;
  /** Tries up to and including the first send (all tries while unsent). */
  triesToSend: number;
  /** Distinct sessions up to and including the first send (all sessions while unsent). */
  sessionsToSend: number;
  totalTries: number;
  repeats: number;
}

export interface ReplayResult {
  styles: Map<string, TickStyle>;
  summary: ClimbSummary;
}

export function compareTicks(a: ReplayTick, b: ReplayTick): number {
  if (a.date !== b.date) return a.date < b.date ? -1 : 1;
  const s = a.sessionCreatedAt.getTime() - b.sessionCreatedAt.getTime();
  if (s !== 0) return s;
  const t = a.createdAt.getTime() - b.createdAt.getTime();
  if (t !== 0) return t;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

export function styleFor(
  discipline: Discipline,
  tick: Pick<ReplayTick, 'tries' | 'sent' | 'hadBeta'>,
  priorTries: number,
  sentBefore: boolean,
): TickStyle {
  if (!tick.sent) return 'ATTEMPT';
  if (sentBefore) return 'REPEAT';
  if (priorTries === 0 && tick.tries === 1) {
    return discipline === 'ROUTE' && !tick.hadBeta ? 'ONSIGHT' : 'FLASH';
  }
  return 'REDPOINT';
}

/** Replays every tick of one climb and returns each tick's style plus the climb summary. */
export function replayClimb(discipline: Discipline, ticks: readonly ReplayTick[]): ReplayResult {
  const ordered = [...ticks].sort(compareTicks);
  const styles = new Map<string, TickStyle>();
  let priorTries = 0;
  let sendStyle: TickStyle | null = null;
  let sentOn: string | null = null;
  let triesToSend = 0;
  let repeats = 0;
  const sessionsBeforeSend = new Set<string>();

  for (const tick of ordered) {
    const style = styleFor(discipline, tick, priorTries, sendStyle !== null);
    styles.set(tick.id, style);
    if (sendStyle === null) {
      sessionsBeforeSend.add(`${tick.date}|${tick.sessionCreatedAt.getTime()}`);
      triesToSend += tick.tries;
      if (style !== 'ATTEMPT') {
        sendStyle = style;
        sentOn = tick.date;
      }
    } else if (style === 'REPEAT') {
      repeats += 1;
    }
    priorTries += tick.tries;
  }

  return {
    styles,
    summary: {
      status: sendStyle ? 'SENT' : ordered.length > 0 ? 'PROJECT' : 'NEW',
      sendStyle,
      sentOn,
      triesToSend,
      sessionsToSend: sessionsBeforeSend.size,
      totalTries: priorTries,
      repeats,
    },
  };
}

export class TransitionError extends Error {}

export type ClimbAction = 'TICK' | 'RETIRE' | 'REOPEN';

/**
 * Guards the manual transitions of the climb state machine. Status changes caused by ticks
 * (NEW → PROJECT → SENT and back when a send is deleted) are derived by replayClimb; the
 * climber only moves a climb in and out of RETIRED.
 */
export function assertCanApply(status: ClimbStatus, action: ClimbAction): void {
  switch (action) {
    case 'TICK':
      if (status === 'RETIRED') {
        throw new TransitionError('This climb is retired. Reopen it before logging new ticks.');
      }
      return;
    case 'RETIRE':
      if (status === 'SENT') throw new TransitionError('A sent climb cannot be retired.');
      if (status === 'RETIRED') throw new TransitionError('This climb is already retired.');
      return;
    case 'REOPEN':
      if (status !== 'RETIRED') throw new TransitionError('Only a retired climb can be reopened.');
      return;
  }
}

/** Status after a replay, keeping RETIRED unless a send now exists (a send always wins). */
export function resolveStatus(retired: boolean, summary: ClimbSummary): ClimbStatus {
  if (summary.status === 'SENT') return 'SENT';
  return retired ? 'RETIRED' : summary.status;
}
