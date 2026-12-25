import type { WeekVolume } from '../api/types';
import { formatDate } from '../lib/format';

/** Twelve weekly columns: total tries (light) with sends (dark) layered in front. */
export function WeekChart({ weeks }: { weeks: WeekVolume[] }) {
  const max = Math.max(1, ...weeks.map((w) => w.tries));
  return (
    <figure>
      <div
        className="flex h-36 items-end gap-1.5"
        role="img"
        aria-label="Tries and sends per week, last 12 weeks"
      >
        {weeks.map((w) => (
          <div key={w.week} className="group relative flex h-full flex-1 flex-col justify-end">
            <div
              className="relative w-full rounded-t-md bg-stone-200"
              style={{ height: `${(w.tries / max) * 100}%`, minHeight: w.sessions ? 4 : 0 }}
            >
              <div
                className="absolute inset-x-0 bottom-0 rounded-t-md bg-rope"
                style={{ height: w.tries ? `${(w.sends / w.tries) * 100}%` : 0 }}
              />
            </div>
            <div className="pointer-events-none absolute -top-14 left-1/2 z-10 hidden w-32 -translate-x-1/2 rounded-lg bg-stone-900 px-2 py-1 text-center text-xs text-white group-hover:block">
              Week of {formatDate(w.week, { weekday: false })}
              <br />
              {w.sessions} sessions · {w.tries} tries · {w.sends} sends
            </div>
          </div>
        ))}
      </div>
      <figcaption className="mt-2 flex items-center justify-between text-xs text-stone-500">
        <span>{formatDate(weeks[0]?.week ?? '', { weekday: false })}</span>
        <span className="flex items-center gap-3">
          <span className="flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm bg-stone-200" /> tries
          </span>
          <span className="flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-sm bg-rope" /> sends
          </span>
        </span>
        <span>This week</span>
      </figcaption>
    </figure>
  );
}
