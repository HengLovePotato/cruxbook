import type { PyramidLevel } from '../api/types';

const SEGMENTS = [
  { key: 'ONSIGHT', label: 'Onsight', className: 'bg-emerald-500' },
  { key: 'FLASH', label: 'Flash', className: 'bg-amber-400' },
  { key: 'REDPOINT', label: 'Redpoint / send', className: 'bg-red-500' },
] as const;

/**
 * The training pyramid, target grade on top. Each row is as wide as its ideal count (1, 2, 4, 8)
 * and fills up with sends, coloured by style; extra sends beyond the target overflow the row.
 */
export function PyramidChart({ levels }: { levels: PyramidLevel[] }) {
  const widest = Math.max(1, ...levels.map((l) => Math.max(l.target, l.sends)));
  return (
    <figure>
      <ol className="space-y-2" aria-label="Grade pyramid">
        {levels.map((level) => {
          const width = (Math.max(level.target, level.sends) / widest) * 100;
          return (
            <li key={level.grade} className="flex items-center gap-3">
              <span className="w-14 shrink-0 text-right text-sm font-bold tabular-nums">
                {level.grade}
              </span>
              <div className="flex flex-1 justify-center">
                <div
                  className="flex h-9 overflow-hidden rounded-lg border-2 border-dashed border-stone-300 bg-stone-100"
                  style={{ width: `${width}%`, minWidth: '2.5rem' }}
                  data-testid={`level-${level.grade}`}
                >
                  {SEGMENTS.map((s) =>
                    Array.from({ length: level.byStyle[s.key] }, (_, i) => (
                      <span
                        key={`${s.key}-${i}`}
                        title={s.label}
                        className={`${s.className} h-full flex-1 border-r border-white/60 last:border-r-0`}
                      />
                    )),
                  )}
                  {Array.from({ length: level.missing }, (_, i) => (
                    <span key={`gap-${i}`} className="h-full flex-1" />
                  ))}
                </div>
              </div>
              <span className="w-20 shrink-0 text-sm tabular-nums text-stone-600">
                {level.sends}/{level.target}
                {level.missing === 0 && <span className="ml-1 text-emerald-600">✓</span>}
              </span>
            </li>
          );
        })}
      </ol>
      <figcaption className="mt-4 flex flex-wrap justify-center gap-4 text-xs text-stone-600">
        {SEGMENTS.map((s) => (
          <span key={s.key} className="flex items-center gap-1.5">
            <span className={`h-3 w-3 rounded-sm ${s.className}`} /> {s.label}
          </span>
        ))}
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-sm border-2 border-dashed border-stone-300 bg-stone-100" />{' '}
          still to do
        </span>
      </figcaption>
    </figure>
  );
}
