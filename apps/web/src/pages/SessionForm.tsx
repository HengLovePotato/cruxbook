import { useState, type FormEvent } from 'react';
import type { Location } from '../api/types';
import { Field } from '../components/ui';

export interface SessionFormValues {
  locationId: string;
  date: string;
  durationMinutes: string;
  energy: string;
  notes: string;
}

/** Shared by "new session" and "edit session". Location is fixed once a session has ticks. */
export function SessionForm({
  initial,
  locations,
  maxDate,
  locationLocked,
  submitLabel,
  pending,
  onSubmit,
  onCancel,
}: {
  initial: SessionFormValues;
  locations: Location[];
  maxDate: string;
  locationLocked?: boolean;
  submitLabel: string;
  pending: boolean;
  onSubmit: (v: {
    locationId: string;
    date: string;
    durationMinutes: number | null;
    energy: number | null;
    notes: string | null;
  }) => void;
  onCancel?: () => void;
}) {
  const [v, setV] = useState(initial);
  const set =
    (k: keyof SessionFormValues) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
      setV((prev) => ({ ...prev, [k]: e.target.value }));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit({
      locationId: v.locationId,
      date: v.date,
      durationMinutes: v.durationMinutes ? Number(v.durationMinutes) : null,
      energy: v.energy ? Number(v.energy) : null,
      notes: v.notes.trim() || null,
    });
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Where"
          htmlFor="s-location"
          hint={locationLocked ? 'Fixed: this session already has ticks.' : undefined}
        >
          <select
            id="s-location"
            required
            className="input"
            value={v.locationId}
            onChange={set('locationId')}
            disabled={locationLocked}
          >
            <option value="" disabled>
              Choose a gym or crag
            </option>
            {locations.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name} ({l.kind === 'GYM' ? 'gym' : 'crag'})
              </option>
            ))}
          </select>
        </Field>
        <Field label="Date" htmlFor="s-date">
          <input
            id="s-date"
            type="date"
            required
            max={maxDate}
            className="input"
            value={v.date}
            onChange={set('date')}
          />
        </Field>
        <Field label="Duration (minutes)" htmlFor="s-duration">
          <input
            id="s-duration"
            type="number"
            min={1}
            max={720}
            inputMode="numeric"
            className="input"
            value={v.durationMinutes}
            onChange={set('durationMinutes')}
          />
        </Field>
        <Field label="Energy" htmlFor="s-energy">
          <select id="s-energy" className="input" value={v.energy} onChange={set('energy')}>
            <option value="">Not recorded</option>
            <option value="1">1 · wrecked</option>
            <option value="2">2 · tired</option>
            <option value="3">3 · normal</option>
            <option value="4">4 · strong</option>
            <option value="5">5 · flying</option>
          </select>
        </Field>
      </div>
      <Field label="Notes" htmlFor="s-notes">
        <textarea
          id="s-notes"
          rows={3}
          maxLength={2000}
          className="input"
          value={v.notes}
          onChange={set('notes')}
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
