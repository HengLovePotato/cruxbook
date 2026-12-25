import { Link, useNavigate } from 'react-router';
import { useLocations, useMe, useSaveSession } from '../api/hooks';
import { EmptyState, ErrorBanner, PageHeader, Spinner } from '../components/ui';
import { todayIn } from '../lib/format';
import { SessionForm } from './SessionForm';

export function NewSessionPage() {
  const { data: me } = useMe();
  const locations = useLocations();
  const save = useSaveSession();
  const navigate = useNavigate();
  if (!me || locations.isPending) return <Spinner />;
  const today = todayIn(me.timezone);

  return (
    <>
      <PageHeader title="Log a session" back={{ to: '/sessions', label: 'Sessions' }} />
      <ErrorBanner error={locations.error ?? save.error} />
      {locations.data && locations.data.length === 0 ? (
        <EmptyState title="Add a place first">
          Sessions happen somewhere.{' '}
          <Link to="/locations" className="font-semibold text-rope underline">
            Add your gym or crag
          </Link>
          .
        </EmptyState>
      ) : (
        <div className="card max-w-2xl">
          <SessionForm
            initial={{
              locationId: locations.data?.[0]?.id ?? '',
              date: today,
              durationMinutes: '',
              energy: '',
              notes: '',
            }}
            locations={locations.data ?? []}
            maxDate={today}
            submitLabel="Start logging"
            pending={save.isPending}
            onSubmit={(v) => save.mutate(v, { onSuccess: (s) => navigate(`/sessions/${s.id}`) })}
          />
        </div>
      )}
    </>
  );
}
