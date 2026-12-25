import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { type ClimbFilters, useClimbs, useLocations, useMe } from '../api/hooks';
import type { ClimbStatus, Discipline } from '../api/types';
import { GradeBadge, StatusBadge, StyleBadge } from '../components/badges';
import { EmptyState, ErrorBanner, PageHeader, Segmented, Spinner } from '../components/ui';
import { plural, relativeDay, STATUS_LABELS, todayIn } from '../lib/format';

const PAGE = 25;
const STATUSES: ClimbStatus[] = ['PROJECT', 'SENT', 'NEW', 'RETIRED'];

export function ClimbsPage() {
  const { data: me } = useMe();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(params.get('q') ?? '');
  const locations = useLocations(true);
  const filters: ClimbFilters = {
    discipline: (params.get('discipline') as Discipline) || undefined,
    status: (params.get('status') as ClimbStatus) || undefined,
    locationId: params.get('locationId') || undefined,
    q: params.get('q') || undefined,
    sort: (params.get('sort') as ClimbFilters['sort']) || 'recent',
    limit: PAGE,
    offset: Number(params.get('offset') ?? 0),
  };
  const { data, error, isPending } = useClimbs(filters);
  const today = me ? todayIn(me.timezone) : '';

  const update = (patch: Record<string, string | undefined>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    if (!('offset' in patch)) next.delete('offset');
    setParams(next, { replace: true });
  };

  return (
    <>
      <PageHeader
        title="Climbs"
        subtitle={data ? plural(data.total, 'climb') : undefined}
        actions={
          <Link to="/climbs/new" className="btn-secondary">
            + Add climb
          </Link>
        }
      />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Segmented
          label="Discipline"
          value={filters.discipline ?? 'ALL'}
          onChange={(d) => update({ discipline: d === 'ALL' ? undefined : d })}
          options={[
            { value: 'ALL', label: 'All' },
            { value: 'BOULDER', label: 'Boulders' },
            { value: 'ROUTE', label: 'Routes' },
          ]}
        />
        <form
          className="min-w-48 flex-1"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            update({ q: search.trim() || undefined });
          }}
        >
          <label htmlFor="climb-search" className="sr-only">
            Search climbs
          </label>
          <input
            id="climb-search"
            type="search"
            className="input"
            placeholder="Search name or sector, press Enter"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </form>
        <label className="sr-only" htmlFor="climb-location">
          Location
        </label>
        <select
          id="climb-location"
          className="input w-auto"
          value={filters.locationId ?? ''}
          onChange={(e) => update({ locationId: e.target.value || undefined })}
        >
          <option value="">All places</option>
          {locations.data?.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </select>
        <label className="sr-only" htmlFor="climb-sort">
          Sort
        </label>
        <select
          id="climb-sort"
          className="input w-auto"
          value={filters.sort}
          onChange={(e) =>
            update({ sort: e.target.value === 'recent' ? undefined : e.target.value })
          }
        >
          <option value="recent">Recently tried</option>
          <option value="grade">Hardest first</option>
          <option value="name">Name</option>
        </select>
      </div>
      <div className="mb-4 flex flex-wrap gap-2" aria-label="Status filter">
        {STATUSES.map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={filters.status === s}
            onClick={() => update({ status: filters.status === s ? undefined : s })}
            className={`rounded-full border px-3 py-1 text-sm ${
              filters.status === s
                ? 'border-stone-900 bg-stone-900 text-white'
                : 'border-stone-300 bg-white text-stone-700 hover:bg-stone-100'
            }`}
          >
            {STATUS_LABELS[s]}
          </button>
        ))}
      </div>
      <ErrorBanner error={error} />
      {isPending ? (
        <Spinner />
      ) : !data || data.items.length === 0 ? (
        <EmptyState title="No climbs match">
          Try another filter, or log a session to add climbs as you go.
        </EmptyState>
      ) : (
        <ul className="divide-y divide-stone-100 rounded-2xl border border-stone-200 bg-white">
          {data.items.map((c) => (
            <li key={c.id}>
              <Link
                to={`/climbs/${c.id}`}
                className="flex items-center gap-3 px-4 py-3 hover:bg-stone-50"
              >
                <GradeBadge grade={c.grade} />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{c.name}</div>
                  <div className="truncate text-xs text-stone-500">
                    {c.location.name}
                    {c.sector ? ` · ${c.sector}` : ''}
                    {c.lastTickedOn ? ` · ${relativeDay(c.lastTickedOn, today)}` : ''}
                  </div>
                </div>
                <div className="hidden text-right text-xs text-stone-500 sm:block">
                  {c.status === 'SENT'
                    ? `${plural(c.triesToSend, 'try', 'tries')} to send`
                    : c.totalTries
                      ? plural(c.totalTries, 'try', 'tries')
                      : ''}
                </div>
                {c.sendStyle ? (
                  <StyleBadge style={c.sendStyle} discipline={c.discipline} />
                ) : (
                  <StatusBadge status={c.status} />
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
      {data && data.total > PAGE && (
        <div className="mt-4 flex items-center justify-between text-sm">
          <button
            className="btn-secondary"
            disabled={!filters.offset}
            onClick={() => update({ offset: String(Math.max(0, (filters.offset ?? 0) - PAGE)) })}
          >
            ← Previous
          </button>
          <span className="text-stone-500">
            {(filters.offset ?? 0) + 1}–{Math.min((filters.offset ?? 0) + PAGE, data.total)} of{' '}
            {data.total}
          </span>
          <button
            className="btn-secondary"
            disabled={(filters.offset ?? 0) + PAGE >= data.total}
            onClick={() => update({ offset: String((filters.offset ?? 0) + PAGE) })}
          >
            Next →
          </button>
        </div>
      )}
    </>
  );
}
