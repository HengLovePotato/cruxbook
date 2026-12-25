import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { type LocationInput, useDeleteLocation, useLocations, useSaveLocation } from '../api/hooks';
import type { Location, LocationKind } from '../api/types';
import { EmptyState, ErrorBanner, Field, PageHeader, Segmented, Spinner } from '../components/ui';
import { formatDate, plural } from '../lib/format';

function LocationForm({
  initial,
  submitLabel,
  pending,
  onSubmit,
  onCancel,
}: {
  initial: LocationInput;
  submitLabel: string;
  pending: boolean;
  onSubmit: (v: LocationInput) => void;
  onCancel?: () => void;
}) {
  const [v, setV] = useState(initial);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit({
      ...v,
      name: v.name.trim(),
      area: v.area?.trim() || null,
      notes: v.notes?.trim() || null,
    });
  };
  const id = initial.name ? 'edit' : 'new';
  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Name" htmlFor={`${id}-loc-name`}>
          <input
            id={`${id}-loc-name`}
            required
            maxLength={80}
            className="input"
            value={v.name}
            onChange={(e) => setV({ ...v, name: e.target.value })}
          />
        </Field>
        <Field label="Area" htmlFor={`${id}-loc-area`}>
          <input
            id={`${id}-loc-area`}
            maxLength={80}
            className="input"
            placeholder="Town or region"
            value={v.area ?? ''}
            onChange={(e) => setV({ ...v, area: e.target.value })}
          />
        </Field>
      </div>
      <Segmented<LocationKind>
        label="Kind"
        value={v.kind}
        onChange={(kind) => setV({ ...v, kind })}
        options={[
          { value: 'GYM', label: 'Indoor gym' },
          { value: 'CRAG', label: 'Outdoor crag' },
        ]}
      />
      <Field label="Notes" htmlFor={`${id}-loc-notes`}>
        <textarea
          id={`${id}-loc-notes`}
          rows={2}
          maxLength={2000}
          className="input"
          value={v.notes ?? ''}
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

function LocationCard({ location }: { location: Location }) {
  const save = useSaveLocation();
  const remove = useDeleteLocation();
  const [editing, setEditing] = useState(false);
  const used = location.climbCount + location.sessionCount > 0;
  return (
    <li className={`card ${location.archived ? 'opacity-70' : ''}`}>
      {editing ? (
        <LocationForm
          initial={{
            name: location.name,
            kind: location.kind,
            area: location.area,
            notes: location.notes,
          }}
          submitLabel="Save"
          pending={save.isPending}
          onCancel={() => setEditing(false)}
          onSubmit={(v) =>
            save.mutate({ id: location.id, ...v }, { onSuccess: () => setEditing(false) })
          }
        />
      ) : (
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-semibold">
              {location.name}{' '}
              <span className="ml-1 rounded-full bg-stone-100 px-2 py-0.5 text-xs font-medium text-stone-600">
                {location.kind === 'GYM' ? 'Gym' : 'Crag'}
              </span>
              {location.archived && (
                <span className="ml-1 text-xs font-medium text-stone-500">Archived</span>
              )}
            </h2>
            <p className="text-sm text-stone-500">
              {[
                location.area,
                plural(location.climbCount, 'climb'),
                plural(location.sessionCount, 'session'),
              ]
                .filter(Boolean)
                .join(' · ')}
              {location.lastSessionOn && ` · last ${formatDate(location.lastSessionOn)}`}
            </p>
            {location.notes && <p className="mt-1 text-sm text-stone-600">{location.notes}</p>}
          </div>
          <div className="flex flex-wrap gap-2">
            {location.climbCount > 0 && (
              <Link to={`/climbs?locationId=${location.id}`} className="btn-secondary">
                Climbs
              </Link>
            )}
            <button type="button" className="btn-secondary" onClick={() => setEditing(true)}>
              Edit
            </button>
            <button
              type="button"
              className="btn-secondary"
              disabled={save.isPending}
              onClick={() => save.mutate({ id: location.id, archived: !location.archived })}
            >
              {location.archived ? 'Unarchive' : 'Archive'}
            </button>
            {!used && (
              <button
                type="button"
                className="btn-danger"
                disabled={remove.isPending}
                onClick={() => {
                  if (window.confirm(`Delete ${location.name}?`)) remove.mutate(location.id);
                }}
              >
                Delete
              </button>
            )}
          </div>
        </div>
      )}
      <ErrorBanner error={save.error ?? remove.error} />
    </li>
  );
}

export function LocationsPage() {
  const [showArchived, setShowArchived] = useState(false);
  const { data, error, isPending } = useLocations(showArchived);
  const create = useSaveLocation();
  const [formKey, setFormKey] = useState(0);

  return (
    <>
      <PageHeader title="Places" subtitle="The gyms and crags you climb at." />
      <section className="card mb-6" aria-label="Add a place">
        <h2 className="mb-3 font-semibold">Add a place</h2>
        <ErrorBanner error={create.error} />
        <LocationForm
          key={formKey}
          initial={{ name: '', kind: 'GYM', area: '', notes: '' }}
          submitLabel="Add place"
          pending={create.isPending}
          onSubmit={(v) => create.mutate(v, { onSuccess: () => setFormKey((k) => k + 1) })}
        />
      </section>
      <label className="mb-3 flex items-center gap-2 text-sm text-stone-600">
        <input
          type="checkbox"
          className="h-4 w-4 accent-rope"
          checked={showArchived}
          onChange={(e) => setShowArchived(e.target.checked)}
        />
        Show archived places
      </label>
      <ErrorBanner error={error} />
      {isPending ? (
        <Spinner />
      ) : !data || data.length === 0 ? (
        <EmptyState title="No places yet">Add the gym or crag you climb at most.</EmptyState>
      ) : (
        <ul className="space-y-3">
          {data.map((l) => (
            <LocationCard key={l.id} location={l} />
          ))}
        </ul>
      )}
    </>
  );
}
