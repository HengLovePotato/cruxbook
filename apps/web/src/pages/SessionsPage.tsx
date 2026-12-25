import { useState } from 'react';
import { Link } from 'react-router';
import { useLocations, useMe, useSessions } from '../api/hooks';
import { GradeBadge } from '../components/badges';
import { EmptyState, ErrorBanner, PageHeader, Spinner } from '../components/ui';
import { formatDate, formatMinutes, plural, todayIn } from '../lib/format';

const PAGE = 20;

export function SessionsPage() {
  const { data: me } = useMe();
  const [offset, setOffset] = useState(0);
  const [locationId, setLocationId] = useState('');
  const locations = useLocations(true);
  const { data, error, isPending } = useSessions({
    limit: PAGE,
    offset,
    locationId: locationId || undefined,
  });
  const today = me ? todayIn(me.timezone) : undefined;

  return (
    <>
      <PageHeader
        title="Sessions"
        subtitle={data ? plural(data.total, 'session') : undefined}
        actions={
          <Link to="/sessions/new" className="btn-accent">
            + Log session
          </Link>
        }
      />
      <div className="mb-4">
        <label htmlFor="session-location" className="sr-only">
          Filter by location
        </label>
        <select
          id="session-location"
          className="input max-w-xs"
          value={locationId}
          onChange={(e) => {
            setLocationId(e.target.value);
            setOffset(0);
          }}
        >
          <option value="">All locations</option>
          {locations.data?.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </select>
      </div>
      <ErrorBanner error={error} />
      {isPending ? (
        <Spinner />
      ) : !data || data.items.length === 0 ? (
        <EmptyState title="No sessions here yet">
          <Link to="/sessions/new" className="font-semibold text-rope underline">
            Log a session
          </Link>{' '}
          to start your logbook.
        </EmptyState>
      ) : (
        <ul className="space-y-2">
          {data.items.map((s) => (
            <li key={s.id}>
              <Link
                to={`/sessions/${s.id}`}
                className="card flex flex-wrap items-center gap-x-4 gap-y-2 transition hover:border-stone-400"
              >
                <div className="w-28 shrink-0">
                  <div className="font-semibold">{formatDate(s.date, { today })}</div>
                  <div className="text-xs text-stone-500">{formatMinutes(s.durationMinutes)}</div>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{s.location.name}</div>
                  <div className="text-xs text-stone-500">
                    {plural(s.tickCount, 'climb')} · {plural(s.tries, 'try', 'tries')} ·{' '}
                    {plural(s.sends, 'send')}
                    {s.energy ? ` · energy ${s.energy}/5` : ''}
                  </div>
                </div>
                <div className="flex gap-1.5">
                  {s.hardestBoulder && <GradeBadge grade={s.hardestBoulder} />}
                  {s.hardestRoute && <GradeBadge grade={s.hardestRoute} />}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {data && data.total > PAGE && (
        <div className="mt-4 flex items-center justify-between text-sm">
          <button
            className="btn-secondary"
            disabled={offset === 0}
            onClick={() => setOffset(Math.max(0, offset - PAGE))}
          >
            ← Newer
          </button>
          <span className="text-stone-500">
            {offset + 1}–{Math.min(offset + PAGE, data.total)} of {data.total}
          </span>
          <button
            className="btn-secondary"
            disabled={offset + PAGE >= data.total}
            onClick={() => setOffset(offset + PAGE)}
          >
            Older →
          </button>
        </div>
      )}
    </>
  );
}
