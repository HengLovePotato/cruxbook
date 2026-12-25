import { useNavigate, useSearchParams } from 'react-router';
import { useGradeTable, useLocations, useMe, useSaveClimb } from '../api/hooks';
import { ErrorBanner, PageHeader, Spinner } from '../components/ui';
import { emptyClimb } from '../lib/grades';
import { ClimbForm } from './ClimbForm';

export function NewClimbPage() {
  const { data: me } = useMe();
  const table = useGradeTable();
  const locations = useLocations();
  const save = useSaveClimb();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  if (!me || !table.data || !locations.data) return <Spinner />;
  const locationId = params.get('locationId') ?? locations.data[0]?.id ?? '';

  return (
    <>
      <PageHeader
        title="Add a climb"
        subtitle="A boulder or route you want to track, before you have tried it."
        back={{ to: '/climbs', label: 'Climbs' }}
      />
      <ErrorBanner error={save.error} />
      <div className="card max-w-2xl">
        <ClimbForm
          initial={emptyClimb(table.data, me, locationId)}
          table={table.data}
          locations={locations.data}
          prefs={me}
          submitLabel="Add climb"
          pending={save.isPending}
          onSubmit={(v) =>
            save.mutate(
              { ...v, sector: v.sector || null, notes: v.notes || null },
              { onSuccess: (c) => navigate(`/climbs/${c.id}`) },
            )
          }
        />
      </div>
    </>
  );
}
