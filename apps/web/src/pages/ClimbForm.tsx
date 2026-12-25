import { useState, type FormEvent } from 'react';
import type {
  BoulderScale,
  Discipline,
  GradeScale,
  GradeTable,
  Location,
  RouteScale,
} from '../api/types';
import { GradePicker } from '../components/GradePicker';
import { Field, Segmented } from '../components/ui';
import { defaultGrade } from '../lib/grades';

export interface ClimbFormValues {
  locationId: string;
  name: string;
  discipline: Discipline;
  gradeScale: GradeScale;
  grade: string;
  sector: string;
  notes: string;
}

/** Create/edit form for a climb. Discipline and location lock once the climb has ticks. */
export function ClimbForm({
  initial,
  table,
  locations,
  prefs,
  locked,
  submitLabel,
  pending,
  onSubmit,
  onCancel,
}: {
  initial: ClimbFormValues;
  table: GradeTable;
  locations: Location[];
  prefs: { boulderScale: BoulderScale; routeScale: RouteScale };
  locked?: boolean;
  submitLabel: string;
  pending: boolean;
  onSubmit: (v: ClimbFormValues) => void;
  onCancel?: () => void;
}) {
  const [v, setV] = useState(initial);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit({ ...v, name: v.name.trim(), sector: v.sector.trim(), notes: v.notes.trim() });
  };
  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Name" htmlFor="c-name">
        <input
          id="c-name"
          required
          maxLength={100}
          className="input"
          value={v.name}
          onChange={(e) => setV({ ...v, name: e.target.value })}
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Where"
          htmlFor="c-location"
          hint={locked ? 'Fixed once the climb has ticks.' : undefined}
        >
          <select
            id="c-location"
            required
            className="input"
            value={v.locationId}
            disabled={locked}
            onChange={(e) => setV({ ...v, locationId: e.target.value })}
          >
            <option value="" disabled>
              Choose a gym or crag
            </option>
            {locations.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        </Field>
        <div>
          <span className="label">Discipline</span>
          {locked ? (
            <p className="py-2 text-sm">{v.discipline === 'BOULDER' ? 'Boulder' : 'Route'}</p>
          ) : (
            <Segmented
              label="Discipline"
              value={v.discipline}
              onChange={(d) => {
                const scale = d === 'BOULDER' ? prefs.boulderScale : prefs.routeScale;
                setV({ ...v, discipline: d, gradeScale: scale, grade: defaultGrade(table, scale) });
              }}
              options={[
                { value: 'BOULDER', label: 'Boulder' },
                { value: 'ROUTE', label: 'Route' },
              ]}
            />
          )}
        </div>
      </div>
      <GradePicker
        table={table}
        discipline={v.discipline}
        scale={v.gradeScale}
        grade={v.grade}
        onChange={({ scale, grade }) => setV({ ...v, gradeScale: scale, grade })}
        idPrefix="c-grade"
      />
      <Field label="Sector, wall or hold colour" htmlFor="c-sector">
        <input
          id="c-sector"
          maxLength={60}
          className="input"
          value={v.sector}
          onChange={(e) => setV({ ...v, sector: e.target.value })}
        />
      </Field>
      <Field label="Notes and beta" htmlFor="c-notes">
        <textarea
          id="c-notes"
          rows={3}
          maxLength={2000}
          className="input"
          value={v.notes}
          onChange={(e) => setV({ ...v, notes: e.target.value })}
        />
      </Field>
      <div className="flex gap-2">
        <button type="submit" className="btn-primary" disabled={pending}>
          {pending ? 'Saving…' : submitLabel}
        </button>
        {onCancel && (
          <button type="button" className="btn-secondary" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
