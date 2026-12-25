import { useMemo, useState, type FormEvent } from 'react';
import type { TickInput } from '../api/hooks';
import type {
  BoulderScale,
  Climb,
  Discipline,
  GradeScale,
  GradeTable,
  RouteScale,
} from '../api/types';
import { defaultGrade } from '../lib/grades';
import { GradePicker } from './GradePicker';
import { TriesStepper } from './TriesStepper';
import { Field, Segmented } from './ui';

export function SentToggle({ sent, onChange }: { sent: boolean; onChange: (s: boolean) => void }) {
  return (
    <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Result">
      <button
        type="button"
        role="radio"
        aria-checked={sent}
        onClick={() => onChange(true)}
        className={`rounded-xl border-2 px-3 py-2 text-sm font-semibold ${
          sent
            ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
            : 'border-stone-200 text-stone-600'
        }`}
      >
        ✓ Sent
      </button>
      <button
        type="button"
        role="radio"
        aria-checked={!sent}
        onClick={() => onChange(false)}
        className={`rounded-xl border-2 px-3 py-2 text-sm font-semibold ${
          !sent ? 'border-stone-700 bg-stone-100 text-stone-900' : 'border-stone-200 text-stone-600'
        }`}
      >
        Not yet
      </button>
    </div>
  );
}

/**
 * Ticks a climb in the current session: pick one of the climbs at this location or describe a
 * new one, then record tries, whether it went and whether you had beta.
 */
export function AddTickForm({
  climbs,
  tickedClimbIds,
  table,
  scales,
  pending,
  onSubmit,
}: {
  climbs: Climb[];
  tickedClimbIds: Set<string>;
  table: GradeTable;
  scales: { boulderScale: BoulderScale; routeScale: RouteScale };
  pending: boolean;
  onSubmit: (input: TickInput, reset: () => void) => void;
}) {
  const available = useMemo(
    () => climbs.filter((c) => c.status !== 'RETIRED' && !tickedClimbIds.has(c.id)),
    [climbs, tickedClimbIds],
  );
  const [mode, setMode] = useState<'existing' | 'new'>(available.length ? 'existing' : 'new');
  const [climbId, setClimbId] = useState('');
  const [search, setSearch] = useState('');
  const [name, setName] = useState('');
  const [discipline, setDiscipline] = useState<Discipline>('BOULDER');
  const [grade, setGrade] = useState<{ scale: GradeScale; grade: string }>(() => ({
    scale: scales.boulderScale,
    grade: defaultGrade(table, scales.boulderScale),
  }));
  const [sector, setSector] = useState('');
  const [tries, setTries] = useState(1);
  const [sent, setSent] = useState(true);
  const [hadBeta, setHadBeta] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filtered = available.filter((c) =>
    `${c.name} ${c.sector ?? ''} ${c.grade.display}`
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  );
  const selected = available.find((c) => c.id === climbId);
  const neverTried = mode === 'new' || (selected?.totalTries ?? 0) === 0;

  const reset = () => {
    setClimbId('');
    setSearch('');
    setName('');
    setSector('');
    setTries(1);
    setSent(true);
    setHadBeta(false);
    setError(null);
  };

  const changeDiscipline = (d: Discipline) => {
    setDiscipline(d);
    const scale = d === 'BOULDER' ? scales.boulderScale : scales.routeScale;
    setGrade({ scale, grade: defaultGrade(table, scale) });
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (mode === 'existing' && !climbId) return setError('Pick the climb you tried.');
    if (mode === 'new' && !name.trim()) return setError('Give the new climb a name.');
    setError(null);
    onSubmit(
      {
        ...(mode === 'existing'
          ? { climbId }
          : {
              newClimb: {
                name: name.trim(),
                discipline,
                gradeScale: grade.scale,
                grade: grade.grade,
                sector: sector.trim() || null,
              },
            }),
        tries,
        sent,
        hadBeta: neverTried ? hadBeta : false,
      },
      reset,
    );
  };

  return (
    <form onSubmit={submit} className="space-y-4" aria-label="Add a tick">
      <Segmented
        label="Which climb"
        value={mode}
        onChange={(m) => {
          setMode(m);
          setError(null);
        }}
        options={[
          { value: 'existing', label: `Existing (${available.length})` },
          { value: 'new', label: 'New climb' },
        ]}
      />

      {mode === 'existing' ? (
        <div className="space-y-2">
          <label htmlFor="tick-search" className="sr-only">
            Search climbs
          </label>
          <input
            id="tick-search"
            className="input"
            placeholder="Search by name, sector or grade"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {filtered.length === 0 ? (
            <p className="text-sm text-stone-500">
              No matching climbs here. Switch to “New climb”.
            </p>
          ) : (
            <ul
              className="max-h-60 divide-y divide-stone-100 overflow-y-auto rounded-xl border border-stone-200"
              role="listbox"
              aria-label="Climbs at this location"
            >
              {filtered.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={climbId === c.id}
                    onClick={() => setClimbId(c.id)}
                    className={`flex w-full items-center gap-3 px-3 py-2 text-left text-sm ${
                      climbId === c.id
                        ? 'bg-orange-50 ring-2 ring-inset ring-rope'
                        : 'hover:bg-stone-50'
                    }`}
                  >
                    <span className="w-12 shrink-0 rounded-md bg-stone-900 px-1.5 py-0.5 text-center text-xs font-bold text-white">
                      {c.grade.display}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{c.name}</span>
                      {c.sector && (
                        <span className="block truncate text-xs text-stone-500">{c.sector}</span>
                      )}
                    </span>
                    <span className="text-xs text-stone-500">
                      {c.status === 'SENT'
                        ? 'sent'
                        : c.totalTries
                          ? `${c.totalTries} tries`
                          : 'new'}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <Field label="Name" htmlFor="tick-name">
            <input
              id="tick-name"
              className="input"
              maxLength={100}
              value={name}
              placeholder="e.g. Yellow cave traverse"
              onChange={(e) => setName(e.target.value)}
            />
          </Field>
          <Segmented
            label="Discipline"
            value={discipline}
            onChange={changeDiscipline}
            options={[
              { value: 'BOULDER', label: 'Boulder' },
              { value: 'ROUTE', label: 'Route' },
            ]}
          />
          <GradePicker
            table={table}
            discipline={discipline}
            scale={grade.scale}
            grade={grade.grade}
            onChange={setGrade}
            idPrefix="tick-grade"
          />
          <Field label="Sector or holds (optional)" htmlFor="tick-sector">
            <input
              id="tick-sector"
              className="input"
              maxLength={60}
              value={sector}
              onChange={(e) => setSector(e.target.value)}
            />
          </Field>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="tick-tries" className="label">
            Tries this session
          </label>
          <TriesStepper id="tick-tries" value={tries} onChange={setTries} />
        </div>
        <div>
          <span className="label">Result</span>
          <SentToggle sent={sent} onChange={setSent} />
        </div>
      </div>
      {neverTried && (
        <label className="flex items-start gap-2 text-sm text-stone-700">
          <input
            type="checkbox"
            className="mt-0.5 h-4 w-4 accent-rope"
            checked={hadBeta}
            onChange={(e) => setHadBeta(e.target.checked)}
          />
          <span>
            I had beta before my first try
            <span className="block text-xs text-stone-500">
              Watched someone or was told the moves: a first-go send is then a flash, not an
              onsight.
            </span>
          </span>
        </label>
      )}
      {error && (
        <p role="alert" className="text-sm font-medium text-red-700">
          {error}
        </p>
      )}
      <button type="submit" className="btn-accent w-full sm:w-auto" disabled={pending}>
        {pending ? 'Saving…' : 'Add tick'}
      </button>
    </form>
  );
}
