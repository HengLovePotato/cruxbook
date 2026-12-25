import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import {
  useClimb,
  useClimbTransition,
  useDeleteClimb,
  useGradeTable,
  useLocations,
  useMe,
  useSaveClimb,
} from '../api/hooks';
import type { ClimbDetail, GradeTable } from '../api/types';
import { GradeBadge, StatusBadge, StyleBadge } from '../components/badges';
import { EmptyState, ErrorBanner, PageHeader, Spinner, Stat } from '../components/ui';
import { formatDate, plural, SCALE_LABELS, styleLabel, todayIn } from '../lib/format';
import { ClimbForm } from './ClimbForm';

function Conversions({ climb, table }: { climb: ClimbDetail; table: GradeTable }) {
  const rows: Array<Record<string, unknown>> =
    climb.discipline === 'BOULDER' ? table.BOULDER : table.ROUTE;
  const row = rows.find((r) => r.index === climb.grade.index);
  if (!row) return null;
  const scales =
    climb.discipline === 'BOULDER' ? (['V', 'FONT'] as const) : (['YDS', 'FRENCH'] as const);
  return (
    <p className="text-sm text-stone-600">
      {scales.map((s) => `${row[s]} ${SCALE_LABELS[s]}`).join(' ≈ ')}
      {climb.grade.scale !== climb.grade.displayScale && ` · logged as ${climb.grade.label}`}
    </p>
  );
}

function summary(c: ClimbDetail): string {
  if (c.status === 'SENT' && c.sendStyle && c.sentOn) {
    const how = styleLabel(c.sendStyle, c.discipline).toLowerCase();
    if (c.sendStyle === 'ONSIGHT' || c.sendStyle === 'FLASH')
      return `${how === 'onsight' ? 'Onsighted' : 'Flashed'} on ${formatDate(c.sentOn)}.`;
    return `Sent on ${formatDate(c.sentOn)} after ${plural(c.triesToSend, 'try', 'tries')} over ${plural(c.sessionsToSend, 'session')}.`;
  }
  if (c.status === 'RETIRED') return 'Retired. Reopen it to keep logging tries.';
  if (c.status === 'PROJECT')
    return `Projecting: ${plural(c.totalTries, 'try', 'tries')} over ${plural(c.sessionsToSend, 'session')} so far.`;
  return 'Not tried yet. Tick it in a session at this location.';
}

export function ClimbPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data: me } = useMe();
  const climb = useClimb(id);
  const table = useGradeTable();
  const locations = useLocations(true);
  const save = useSaveClimb();
  const transition = useClimbTransition();
  const remove = useDeleteClimb();
  const [editing, setEditing] = useState(false);

  if (climb.isPending || !me) return <Spinner />;
  if (climb.error) return <ErrorBanner error={climb.error} />;
  const c = climb.data;
  const today = todayIn(me.timezone);

  return (
    <>
      <PageHeader
        back={{ to: '/climbs', label: 'Climbs' }}
        title={
          <span className="flex items-center gap-3">
            <GradeBadge grade={c.grade} size="lg" />
            <span className="min-w-0 break-words">{c.name}</span>
          </span>
        }
        subtitle={
          <>
            {c.discipline === 'BOULDER' ? 'Boulder' : 'Route'} at {c.location.name}
            {c.sector ? ` · ${c.sector}` : ''}
          </>
        }
        actions={
          <>
            <button type="button" className="btn-secondary" onClick={() => setEditing((e) => !e)}>
              {editing ? 'Close' : 'Edit'}
            </button>
            {(c.status === 'NEW' || c.status === 'PROJECT') && (
              <button
                type="button"
                className="btn-secondary"
                disabled={transition.isPending}
                onClick={() => transition.mutate({ id: c.id, action: 'retire' })}
              >
                Retire
              </button>
            )}
            {c.status === 'RETIRED' && (
              <button
                type="button"
                className="btn-primary"
                disabled={transition.isPending}
                onClick={() => transition.mutate({ id: c.id, action: 'reopen' })}
              >
                Reopen
              </button>
            )}
            <button
              type="button"
              className="btn-danger"
              disabled={remove.isPending}
              onClick={() => {
                if (
                  window.confirm(`Delete “${c.name}” and its ${plural(c.ticks.length, 'tick')}?`)
                ) {
                  remove.mutate(c.id, { onSuccess: () => navigate('/climbs', { replace: true }) });
                }
              }}
            >
              Delete
            </button>
          </>
        }
      />
      <ErrorBanner error={save.error ?? transition.error ?? remove.error} />

      {editing && table.data && locations.data && (
        <div className="card mb-4">
          <ClimbForm
            initial={{
              locationId: c.location.id,
              name: c.name,
              discipline: c.discipline,
              gradeScale: c.grade.scale,
              grade: c.grade.label,
              sector: c.sector ?? '',
              notes: c.notes ?? '',
            }}
            table={table.data}
            locations={locations.data}
            prefs={me}
            locked={c.ticks.length > 0}
            submitLabel="Save climb"
            pending={save.isPending}
            onCancel={() => setEditing(false)}
            onSubmit={(v) => {
              const locked = c.ticks.length > 0;
              save.mutate(
                {
                  id: c.id,
                  name: v.name,
                  gradeScale: v.gradeScale,
                  grade: v.grade,
                  sector: v.sector || null,
                  notes: v.notes || null,
                  ...(locked ? {} : { discipline: v.discipline, locationId: v.locationId }),
                },
                { onSuccess: () => setEditing(false) },
              );
            }}
          />
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="card space-y-4 lg:col-span-1" aria-label="Summary">
          <div className="flex items-center gap-2">
            <StatusBadge status={c.status} />
            {c.sendStyle && <StyleBadge style={c.sendStyle} discipline={c.discipline} />}
          </div>
          <p className="text-sm text-stone-700" data-testid="climb-summary">
            {summary(c)}
          </p>
          {table.data && <Conversions climb={c} table={table.data} />}
          <div className="grid grid-cols-3 gap-3 border-t border-stone-100 pt-4">
            <Stat label="Tries" value={c.totalTries} />
            <Stat label="Sessions" value={new Set(c.ticks.map((t) => t.sessionId)).size} />
            <Stat label="Repeats" value={c.repeats} />
          </div>
          {c.notes && (
            <p className="whitespace-pre-line border-t border-stone-100 pt-4 text-sm text-stone-700">
              {c.notes}
            </p>
          )}
        </section>

        <section className="card lg:col-span-2" aria-label="History">
          <h2 className="mb-3 font-semibold">History</h2>
          {c.ticks.length === 0 ? (
            <EmptyState title="No ticks yet">
              <Link to="/sessions/new" className="font-semibold text-rope underline">
                Log a session
              </Link>{' '}
              at {c.location.name} to tick it.
            </EmptyState>
          ) : (
            <ol className="relative ml-2 space-y-4 border-l-2 border-stone-200 pl-5">
              {c.ticks.map((t) => (
                <li key={t.id} className="relative">
                  <span
                    className={`absolute -left-[27px] top-1 h-3 w-3 rounded-full ring-4 ring-white ${
                      t.sent ? 'bg-rope' : 'bg-stone-300'
                    }`}
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <Link to={`/sessions/${t.sessionId}`} className="font-medium hover:underline">
                      {formatDate(t.date, { today })}
                    </Link>
                    <StyleBadge style={t.style} discipline={c.discipline} />
                    <span className="text-sm text-stone-500">
                      {plural(t.tries, 'try', 'tries')}
                    </span>
                    {t.hadBeta && <span className="text-xs text-stone-400">with beta</span>}
                  </div>
                  {t.notes && <p className="mt-1 text-sm text-stone-600">{t.notes}</p>}
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </>
  );
}
