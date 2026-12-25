import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import {
  useAddTick,
  useClimbs,
  useDeleteSession,
  useDeleteTick,
  useGradeTable,
  useLocations,
  useMe,
  useSaveSession,
  useSession,
  useUpdateTick,
} from '../api/hooks';
import type { Tick } from '../api/types';
import { AddTickForm, SentToggle } from '../components/AddTickForm';
import { GradeBadge, StyleBadge } from '../components/badges';
import { TriesStepper } from '../components/TriesStepper';
import { EmptyState, ErrorBanner, PageHeader, Spinner, Stat } from '../components/ui';
import { formatDate, formatMinutes, plural, todayIn } from '../lib/format';
import { SessionForm } from './SessionForm';

function TickRow({ tick }: { tick: Tick }) {
  const update = useUpdateTick();
  const remove = useDeleteTick();
  const [editing, setEditing] = useState(false);
  const [tries, setTries] = useState(tick.tries);
  const [sent, setSent] = useState(tick.sent);

  return (
    <li className="py-3" data-testid="tick-row">
      <div className="flex items-center gap-3">
        <GradeBadge grade={tick.climb.grade} />
        <div className="min-w-0 flex-1">
          <Link
            to={`/climbs/${tick.climb.id}`}
            className="block truncate font-medium hover:underline"
          >
            {tick.climb.name}
          </Link>
          <div className="text-xs text-stone-500">
            {plural(tick.tries, 'try', 'tries')}
            {tick.climb.sector ? ` · ${tick.climb.sector}` : ''}
          </div>
        </div>
        <StyleBadge style={tick.style} discipline={tick.climb.discipline} />
        <button
          type="button"
          className="rounded-lg px-2 py-1 text-xs text-stone-500 hover:bg-stone-100"
          onClick={() => setEditing((e) => !e)}
          aria-expanded={editing}
        >
          {editing ? 'Close' : 'Edit'}
        </button>
      </div>
      {editing && (
        <div className="mt-3 flex flex-wrap items-end gap-3 rounded-xl bg-stone-50 p-3">
          <div>
            <span className="label">Tries</span>
            <TriesStepper value={tries} onChange={setTries} />
          </div>
          <div className="w-48">
            <span className="label">Result</span>
            <SentToggle sent={sent} onChange={setSent} />
          </div>
          <button
            type="button"
            className="btn-primary"
            disabled={update.isPending}
            onClick={() =>
              update.mutate({ id: tick.id, tries, sent }, { onSuccess: () => setEditing(false) })
            }
          >
            Save
          </button>
          <button
            type="button"
            className="btn-danger"
            disabled={remove.isPending}
            onClick={() => {
              if (window.confirm(`Remove the tick on “${tick.climb.name}”?`))
                remove.mutate(tick.id);
            }}
          >
            Remove
          </button>
          <ErrorBanner error={update.error ?? remove.error} />
        </div>
      )}
    </li>
  );
}

export function SessionPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data: me } = useMe();
  const session = useSession(id);
  const table = useGradeTable();
  const locations = useLocations(true);
  const locationId = session.data?.location.id;
  const climbs = useClimbs({ locationId, limit: 100, sort: 'name' }, Boolean(locationId));
  const addTick = useAddTick(id ?? '');
  const save = useSaveSession();
  const remove = useDeleteSession();
  const [editing, setEditing] = useState(false);

  if (session.isPending || !me) return <Spinner />;
  if (session.error) return <ErrorBanner error={session.error} />;
  const s = session.data;
  const today = todayIn(me.timezone);
  const ticked = new Set(s.ticks.map((t) => t.climb.id));

  return (
    <>
      <PageHeader
        back={{ to: '/sessions', label: 'Sessions' }}
        title={`${formatDate(s.date, { today })} · ${s.location.name}`}
        subtitle={[
          formatMinutes(s.durationMinutes),
          s.energy ? `energy ${s.energy}/5` : '',
          s.notes ?? '',
        ]
          .filter(Boolean)
          .join(' · ')}
        actions={
          <>
            <button type="button" className="btn-secondary" onClick={() => setEditing((e) => !e)}>
              {editing ? 'Close' : 'Edit session'}
            </button>
            <button
              type="button"
              className="btn-danger"
              disabled={remove.isPending}
              onClick={() => {
                if (window.confirm('Delete this session and all of its ticks?')) {
                  remove.mutate(s.id, {
                    onSuccess: () => navigate('/sessions', { replace: true }),
                  });
                }
              }}
            >
              Delete
            </button>
          </>
        }
      />
      <ErrorBanner error={save.error ?? remove.error} />
      {editing && (
        <div className="card mb-4">
          <SessionForm
            initial={{
              locationId: s.location.id,
              date: s.date,
              durationMinutes: s.durationMinutes ? String(s.durationMinutes) : '',
              energy: s.energy ? String(s.energy) : '',
              notes: s.notes ?? '',
            }}
            locations={locations.data ?? []}
            maxDate={today}
            locationLocked={s.ticks.length > 0}
            submitLabel="Save session"
            pending={save.isPending}
            onSubmit={(v) =>
              save.mutate({ id: s.id, ...v }, { onSuccess: () => setEditing(false) })
            }
            onCancel={() => setEditing(false)}
          />
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-5">
        <section className="card lg:col-span-3" aria-label="Ticks">
          <div className="mb-3 grid grid-cols-3 gap-3">
            <Stat label="Climbs" value={s.tickCount} />
            <Stat label="Tries" value={s.tries} />
            <Stat label="Sends" value={s.sends} />
          </div>
          {s.ticks.length === 0 ? (
            <EmptyState title="Nothing ticked yet">
              Add the first climb you tried with the form.
            </EmptyState>
          ) : (
            <ul className="divide-y divide-stone-100">
              {s.ticks.map((t) => (
                <TickRow key={`${t.id}-${t.tries}-${t.sent}`} tick={t} />
              ))}
            </ul>
          )}
        </section>
        <section className="card lg:col-span-2" aria-label="Log a climb">
          <h2 className="mb-3 font-semibold">Log a climb</h2>
          <ErrorBanner error={addTick.error ?? climbs.error ?? table.error} />
          {table.data && climbs.data ? (
            <AddTickForm
              key={s.id}
              climbs={climbs.data.items}
              tickedClimbIds={ticked}
              table={table.data}
              scales={me}
              pending={addTick.isPending}
              onSubmit={(input, reset) => addTick.mutate(input, { onSuccess: reset })}
            />
          ) : (
            <Spinner />
          )}
        </section>
      </div>
    </>
  );
}
