import type { ClimbStatus, Discipline, GradeView, TickStyle } from '../api/types';
import { STATUS_LABELS, styleLabel } from '../lib/format';

const STYLE_CLASSES: Record<TickStyle, string> = {
  ONSIGHT: 'bg-emerald-100 text-emerald-800 ring-emerald-200',
  FLASH: 'bg-amber-100 text-amber-800 ring-amber-200',
  REDPOINT: 'bg-red-100 text-red-800 ring-red-200',
  REPEAT: 'bg-sky-100 text-sky-800 ring-sky-200',
  ATTEMPT: 'bg-stone-100 text-stone-600 ring-stone-200',
};

export function StyleBadge({ style, discipline }: { style: TickStyle; discipline: Discipline }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset ${STYLE_CLASSES[style]}`}
    >
      {styleLabel(style, discipline)}
    </span>
  );
}

const STATUS_CLASSES: Record<ClimbStatus, string> = {
  NEW: 'bg-stone-100 text-stone-600',
  PROJECT: 'bg-orange-100 text-orange-800',
  SENT: 'bg-emerald-100 text-emerald-800',
  RETIRED: 'bg-stone-200 text-stone-500 line-through decoration-1',
};

export function StatusBadge({ status }: { status: ClimbStatus }) {
  return (
    <span
      className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_CLASSES[status]}`}
    >
      {STATUS_LABELS[status]}
    </span>
  );
}

/** The grade in the viewer's scale, with the original as a tooltip when converted. */
export function GradeBadge({ grade, size = 'md' }: { grade: GradeView; size?: 'md' | 'lg' }) {
  const converted = grade.scale !== grade.displayScale;
  return (
    <span
      title={converted ? `Logged as ${grade.label} (${grade.scale})` : undefined}
      className={`inline-flex min-w-[3rem] items-center justify-center rounded-lg bg-stone-900 font-bold tabular-nums text-white ${
        size === 'lg' ? 'px-3 py-1.5 text-xl' : 'px-2 py-0.5 text-sm'
      }`}
    >
      {grade.display}
    </span>
  );
}
