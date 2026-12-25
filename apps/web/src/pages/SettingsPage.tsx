import { useMemo, useState, type FormEvent } from 'react';
import { useLogout, useMe, useUpdateProfile } from '../api/hooks';
import type { BoulderScale, RouteScale } from '../api/types';
import { ErrorBanner, Field, PageHeader, Segmented, Spinner } from '../components/ui';

export function SettingsPage() {
  const { data: me } = useMe();
  if (!me) return <Spinner />;
  return <SettingsForm key={me.id} me={me} />;
}

function SettingsForm({ me }: { me: NonNullable<ReturnType<typeof useMe>['data']> }) {
  const update = useUpdateProfile();
  const logout = useLogout();
  const [displayName, setDisplayName] = useState(me.displayName);
  const [timezone, setTimezone] = useState(me.timezone);
  const [boulderScale, setBoulderScale] = useState<BoulderScale>(me.boulderScale);
  const [routeScale, setRouteScale] = useState<RouteScale>(me.routeScale);
  const [saved, setSaved] = useState(false);
  const zones = useMemo(() => {
    const all = Intl.supportedValuesOf?.('timeZone') ?? [];
    return all.includes(me.timezone) ? all : [me.timezone, ...all];
  }, [me.timezone]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setSaved(false);
    update.mutate(
      { displayName, timezone, boulderScale, routeScale },
      { onSuccess: () => setSaved(true) },
    );
  };

  return (
    <>
      <PageHeader title="Settings" subtitle={me.email} />
      <ErrorBanner error={update.error} />
      <form onSubmit={submit} className="card max-w-2xl space-y-5">
        <Field label="Display name" htmlFor="set-name">
          <input
            id="set-name"
            required
            maxLength={60}
            className="input"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
          />
        </Field>
        <Field
          label="Time zone"
          htmlFor="set-tz"
          hint="Decides what “today” and “this week” mean for dates and streaks."
        >
          <select
            id="set-tz"
            className="input"
            value={timezone}
            onChange={(e) => setTimezone(e.target.value)}
          >
            {zones.map((z) => (
              <option key={z} value={z}>
                {z}
              </option>
            ))}
          </select>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <span className="label">Boulder grades</span>
            <Segmented<BoulderScale>
              label="Boulder grades"
              value={boulderScale}
              onChange={setBoulderScale}
              options={[
                { value: 'V', label: 'V scale' },
                { value: 'FONT', label: 'Font' },
              ]}
            />
          </div>
          <div>
            <span className="label">Route grades</span>
            <Segmented<RouteScale>
              label="Route grades"
              value={routeScale}
              onChange={setRouteScale}
              options={[
                { value: 'YDS', label: 'YDS' },
                { value: 'FRENCH', label: 'French' },
              ]}
            />
          </div>
        </div>
        <p className="text-xs text-stone-500">
          Grades are always stored as you entered them; this only changes how they are shown.
        </p>
        <div className="flex items-center gap-3">
          <button type="submit" className="btn-primary" disabled={update.isPending}>
            {update.isPending ? 'Saving…' : 'Save settings'}
          </button>
          {saved && (
            <span role="status" className="text-sm text-emerald-700">
              Saved
            </span>
          )}
        </div>
      </form>
      <button type="button" className="btn-secondary mt-6" onClick={() => logout.mutate()}>
        Sign out
      </button>
    </>
  );
}
