import { useState } from 'react';
import { useGradeTable, useMe, usePyramid } from '../api/hooks';
import type { Discipline, GradeScale } from '../api/types';
import { PyramidChart } from '../components/PyramidChart';
import { ErrorBanner, PageHeader, Segmented, Spinner } from '../components/ui';
import { formatDate, plural, SCALE_LABELS } from '../lib/format';
import { gradesOf, scalesOf } from '../lib/grades';

const WINDOWS = [
  { value: '30', label: '30 days' },
  { value: '90', label: '90 days' },
  { value: '365', label: '1 year' },
  { value: '0', label: 'All time' },
];

export function PyramidPage() {
  const { data: me } = useMe();
  const table = useGradeTable();
  const [discipline, setDiscipline] = useState<Discipline>('BOULDER');
  const [days, setDays] = useState('90');
  const [scaleChoice, setScaleChoice] = useState<GradeScale | ''>('');
  const [target, setTarget] = useState('');
  const preferred = me ? (discipline === 'BOULDER' ? me.boulderScale : me.routeScale) : 'V';
  const scale = scaleChoice || preferred;
  const pyramid = usePyramid({
    discipline,
    days: Number(days),
    scale,
    target: target || undefined,
  });

  return (
    <>
      <PageHeader
        title="Grade pyramid"
        subtitle="First sends only. To earn a project grade, aim for 2 sends one grade below, 4 below that and 8 below that."
      />
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <Segmented
          label="Discipline"
          value={discipline}
          onChange={(d) => {
            setDiscipline(d);
            setScaleChoice('');
            setTarget('');
          }}
          options={[
            { value: 'BOULDER', label: 'Boulders' },
            { value: 'ROUTE', label: 'Routes' },
          ]}
        />
        <Segmented label="Window" value={days} onChange={setDays} options={WINDOWS} />
        <label htmlFor="p-scale" className="sr-only">
          Scale
        </label>
        <select
          id="p-scale"
          className="input w-auto"
          value={scale}
          onChange={(e) => {
            setScaleChoice(e.target.value as GradeScale);
            setTarget('');
          }}
        >
          {scalesOf(discipline).map((s) => (
            <option key={s} value={s}>
              {SCALE_LABELS[s]}
            </option>
          ))}
        </select>
        <label htmlFor="p-target" className="sr-only">
          Target grade
        </label>
        <select
          id="p-target"
          className="input w-auto"
          value={target}
          onChange={(e) => setTarget(e.target.value)}
        >
          <option value="">Target: next grade up</option>
          {table.data &&
            gradesOf(table.data, scale).map((g) => (
              <option key={g} value={g}>
                Target: {g}
              </option>
            ))}
        </select>
      </div>
      <ErrorBanner error={pyramid.error} />
      {pyramid.isPending ? (
        <Spinner />
      ) : pyramid.data ? (
        <div className="grid gap-4 lg:grid-cols-3">
          <section className="card lg:col-span-2" aria-label="Pyramid">
            <PyramidChart levels={pyramid.data.levels} />
          </section>
          <section className="card space-y-3" aria-label="Advice">
            <h2 className="font-semibold">What to climb next</h2>
            <p
              className={`text-lg font-semibold ${pyramid.data.ready ? 'text-emerald-700' : 'text-stone-900'}`}
              data-testid="pyramid-advice"
            >
              {pyramid.data.advice}
            </p>
            <dl className="grid grid-cols-2 gap-2 text-sm">
              <dt className="text-stone-500">Hardest send</dt>
              <dd className="font-medium">{pyramid.data.maxGrade ?? '—'}</dd>
              <dt className="text-stone-500">First sends</dt>
              <dd className="font-medium">{pyramid.data.totalSends}</dd>
              <dt className="text-stone-500">Window</dt>
              <dd className="font-medium">
                {pyramid.data.from ? `since ${formatDate(pyramid.data.from)}` : 'all time'}
              </dd>
            </dl>
            {pyramid.data.levels.some((l) => l.missing > 0) && (
              <ul className="space-y-1 border-t border-stone-100 pt-3 text-sm text-stone-600">
                {pyramid.data.levels
                  .filter((l) => l.missing > 0)
                  .map((l) => (
                    <li key={l.grade}>
                      <span className="font-semibold text-stone-900">{l.grade}</span>:{' '}
                      {plural(l.missing, 'more send')}
                    </li>
                  ))}
              </ul>
            )}
          </section>
        </div>
      ) : null}
    </>
  );
}
