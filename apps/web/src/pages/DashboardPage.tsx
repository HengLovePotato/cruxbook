import { Link } from 'react-router';
import { useMe, useOverview } from '../api/hooks';
import type { BestSend, Discipline, Overview } from '../api/types';
import { GradeBadge, StyleBadge } from '../components/badges';
import { EmptyState, ErrorBanner, PageHeader, Spinner, Stat } from '../components/ui';
import { WeekChart } from '../components/WeekChart';
import { formatDate, plural, relativeDay } from '../lib/format';

function StreakCard({ streak }: { streak: Overview['streak'] }) {
  return (
    <section
      className="card flex flex-col justify-between bg-stone-900 text-white"
      aria-label="Weekly streak"
    >
      <div className="text-xs font-medium uppercase tracking-wide text-stone-400">
        Weekly streak
      </div>
      <div className="mt-2 flex items-baseline gap-2">
        <span className="text-5xl font-black tabular-nums" data-testid="streak-current">
          {streak.current}
        </span>
        <span className="text-stone-300">{streak.current === 1 ? 'week' : 'weeks'}</span>
      </div>
      <p className="mt-3 text-sm text-stone-300">
        {streak.current === 0
          ? 'Climb this week to start a streak.'
          : streak.thisWeekDone
            ? 'This week is in the bag.'
            : 'Climb before Sunday to keep it going.'}
      </p>
      <p className="mt-1 text-xs text-stone-400">Longest: {plural(streak.longest, 'week')}</p>
    </section>
  );
}

function BestCard({
  discipline,
  best,
}: {
  discipline: Discipline;
  best: Overview['best'][number];
}) {
  const row = (label: string, s: BestSend | null) => (
    <div className="flex items-center justify-between gap-3 py-2">
      <span className="text-sm text-stone-500">{label}</span>
      {s ? (
        <Link
          to={`/climbs/${s.climbId}`}
          className="flex min-w-0 items-center gap-2 hover:underline"
        >
          <span className="truncate text-sm font-medium">{s.name}</span>
          <GradeBadge grade={s.grade} />
        </Link>
      ) : (
        <span className="text-sm text-stone-400">—</span>
      )}
    </div>
  );
  return (
    <section className="card" aria-label={`Best ${discipline.toLowerCase()} sends`}>
      <h2 className="font-semibold">{discipline === 'BOULDER' ? 'Bouldering' : 'Routes'}</h2>
      <div className="mt-1 divide-y divide-stone-100">
        {row('Hardest send', best.allTime)}
        {row('Last 90 days', best.recent)}
        {row(discipline === 'BOULDER' ? 'Hardest flash' : 'Hardest onsight/flash', best.firstGo)}
      </div>
    </section>
  );
}

export function DashboardPage() {
  const { data: me } = useMe();
  const { data, error, isPending } = useOverview();
  if (isPending) return <Spinner />;
  if (error) return <ErrorBanner error={error} />;

  const firstName = me?.displayName.split(' ')[0] ?? 'climber';
  return (
    <>
      <PageHeader
        title={`Hi, ${firstName}`}
        subtitle={`${formatDate(data.today)} · ${plural(data.totals.sessions, 'session')} logged · ${plural(
          data.totals.sends,
          'climb',
        )} sent`}
        actions={
          <Link to="/sessions/new" className="btn-accent sm:hidden">
            + Log a session
          </Link>
        }
      />

      <div className="grid gap-4 md:grid-cols-3">
        <StreakCard streak={data.streak} />
        <section className="card md:col-span-2" aria-label="Weekly volume">
          <div className="mb-4 grid grid-cols-3 gap-4">
            <Stat label="Sessions this week" value={data.thisWeek.sessions} />
            <Stat label="Tries" value={data.thisWeek.tries} />
            <Stat label="Sends" value={data.thisWeek.sends} />
          </div>
          <WeekChart weeks={data.weeks} />
        </section>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        {data.best.map((b) => (
          <BestCard key={b.discipline} discipline={b.discipline} best={b} />
        ))}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="card" aria-label="Projects">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="font-semibold">Projects</h2>
            <Link
              to="/climbs?status=PROJECT"
              className="text-sm text-stone-500 hover:text-stone-900"
            >
              All {data.totals.projects} →
            </Link>
          </div>
          {data.projects.length === 0 ? (
            <p className="py-4 text-sm text-stone-500">
              No open projects. Something unsent you keep going back to will show up here.
            </p>
          ) : (
            <ul className="divide-y divide-stone-100">
              {data.projects.map((p) => (
                <li key={p.id}>
                  <Link
                    to={`/climbs/${p.id}`}
                    className="flex items-center gap-3 py-2.5 hover:bg-stone-50"
                  >
                    <GradeBadge grade={p.grade} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{p.name}</span>
                      <span className="block text-xs text-stone-500">
                        {p.location.name} · {plural(p.totalTries, 'try', 'tries')} over{' '}
                        {plural(p.sessionsToSend, 'session')}
                      </span>
                    </span>
                    {p.lastTickedOn && (
                      <span className="text-xs text-stone-400">
                        {relativeDay(p.lastTickedOn, data.today)}
                      </span>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card" aria-label="Recent sessions">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="font-semibold">Recent sessions</h2>
            <Link to="/sessions" className="text-sm text-stone-500 hover:text-stone-900">
              All →
            </Link>
          </div>
          {data.recentSessions.length === 0 ? (
            <EmptyState title="No sessions yet">
              <Link to="/sessions/new" className="font-semibold text-rope underline">
                Log your first session
              </Link>
            </EmptyState>
          ) : (
            <ul className="divide-y divide-stone-100">
              {data.recentSessions.map((s) => (
                <li key={s.id}>
                  <Link
                    to={`/sessions/${s.id}`}
                    className="flex items-center gap-3 py-2.5 hover:bg-stone-50"
                  >
                    <span className="w-24 shrink-0 text-sm font-medium">
                      {relativeDay(s.date, data.today)}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-sm text-stone-600">
                      {s.location.name}
                    </span>
                    <span className="text-xs text-stone-500">
                      {s.sends}/{s.tickCount} sent
                    </span>
                    {(s.hardestBoulder ?? s.hardestRoute) && (
                      <GradeBadge grade={(s.hardestBoulder ?? s.hardestRoute)!} />
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {data.recentSessions[0] && data.recentSessions[0].tickCount > 0 && (
        <p className="mt-6 text-center text-xs text-stone-400">
          Styles like <StyleBadge style="FLASH" discipline="BOULDER" /> and{' '}
          <StyleBadge style="REDPOINT" discipline="ROUTE" /> are worked out from your full history.
        </p>
      )}
    </>
  );
}
