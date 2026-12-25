---
status: accepted
date: 2026-12-26
---

# Derive ascent styles by replaying each climb's history

## Context and problem statement

A tick's style (onsight, flash, redpoint, repeat, attempt) depends on every earlier tick of the same climb. Climbers log late, out of order and with mistakes: they fix the number of tries, delete a session, or move a session to the right date. Two requests can also tick the same climb at once, for example from a phone and a laptop. How do we keep styles and the climb's status correct?

## Decision drivers

- Correct after any edit, delete or re-date, not only for append-only logging.
- Safe under concurrent writes.
- Simple enough to unit-test exhaustively.
- Fast reads for lists, the dashboard and the pyramid.

## Considered options

1. **Client chooses the style** (a dropdown on each tick).
2. **Compute the style once at insert time** from the ticks that exist then.
3. **Replay**: store only facts (tries, sent, had beta) and recompute every tick's style plus the climb summary from the full history after each change, inside the same transaction, with the climb row locked.
4. **Compute on read** (a SQL window function or view) and store nothing derived.

## Decision outcome

Chosen option: **3, replay**, implemented by the pure function `replayClimb` (`apps/api/src/domain/ascent.ts`) and `AscentService`. The service locks affected climbs with `SELECT … FOR UPDATE` in ascending id order, replays them and writes the derived columns. Derived columns are never accepted from clients.

### Consequences

- Good: styles are always consistent with the facts, whatever the order of edits. Moving a session re-labels everything after it.
- Good: the rules live in one pure function with direct unit tests. The integration suite covers edits, deletes, re-dating and eight concurrent ticks on one climb.
- Good: reads stay cheap. Lists and stats use the stored `status`, `send_style` and `sent_on` columns and indexes.
- Bad: every tick write replays the whole climb. That's fine for real logbooks (tens of ticks per climb), but it would need revisiting for climbs with thousands of ticks.
- Bad: derived data is duplicated. CHECK constraints (`sent = (style <> 'ATTEMPT')`, `status = 'SENT' ⇔ send columns`) guard against inconsistent writes.

### Confirmation

`ascent.spec.ts` (unit) and `sessions.int.test.ts` (integration, including the concurrency test) must pass. Code review checks that every write path touching ticks or session dates calls `AscentService.recompute`.

## Pros and cons of the other options

- **Client chooses**: simple, but users mislabel and nothing fixes labels when history changes. It also lets the pyramid be gamed.
- **Insert-time only**: wrong as soon as anything earlier is edited or a session is back-dated.
- **Compute on read**: always correct, but every list, stat and pyramid query becomes a window query over all ticks, and status filters can't use an index.
