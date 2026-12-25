import type { Discipline, GradeScale, GradeTable } from '../api/types';
import { SCALE_LABELS } from '../lib/format';
import { gradesOf, scalesOf } from '../lib/grades';

/** Scale + grade selects; switching scale converts the selected grade when possible. */
export function GradePicker({
  table,
  discipline,
  scale,
  grade,
  onChange,
  idPrefix = 'grade',
}: {
  table: GradeTable;
  discipline: Discipline;
  scale: GradeScale;
  grade: string;
  onChange: (next: { scale: GradeScale; grade: string }) => void;
  idPrefix?: string;
}) {
  const grades = gradesOf(table, scale);
  return (
    <div className="grid grid-cols-2 gap-3">
      <div>
        <label htmlFor={`${idPrefix}-scale`} className="label">
          Scale
        </label>
        <select
          id={`${idPrefix}-scale`}
          className="input"
          value={scale}
          onChange={(e) => {
            const next = e.target.value as GradeScale;
            onChange({ scale: next, grade: convertLabel(table, scale, grade, next) });
          }}
        >
          {scalesOf(discipline).map((s) => (
            <option key={s} value={s}>
              {SCALE_LABELS[s]}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor={`${idPrefix}-value`} className="label">
          Grade
        </label>
        <select
          id={`${idPrefix}-value`}
          className="input"
          value={grade}
          onChange={(e) => onChange({ scale, grade: e.target.value })}
        >
          {grades.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

function convertLabel(table: GradeTable, from: GradeScale, label: string, to: GradeScale): string {
  const rows = from === 'V' || from === 'FONT' ? table.BOULDER : table.ROUTE;
  const row = rows.find((r) => (r as Record<string, unknown>)[from] === label);
  const converted = row ? ((row as Record<string, unknown>)[to] as string | undefined) : undefined;
  return converted ?? gradesOf(table, to)[0] ?? '';
}
