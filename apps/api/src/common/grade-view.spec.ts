import { describe, expect, it } from 'vitest';
import { gradeView, preferredScale } from './grade-view.js';

const prefs = { boulderScale: 'FONT' as const, routeScale: 'YDS' as const };

describe('gradeView', () => {
  it('picks the preferred scale per discipline', () => {
    expect(preferredScale(prefs, 'BOULDER')).toBe('FONT');
    expect(preferredScale(prefs, 'ROUTE')).toBe('YDS');
  });

  it('converts to the preferred scale', () => {
    const v = gradeView(
      { gradeLabel: 'V4', gradeScale: 'V', gradeIndex: 7, discipline: 'BOULDER' },
      prefs,
    );
    expect(v).toEqual({ label: 'V4', scale: 'V', index: 7, display: '6B', displayScale: 'FONT' });
  });

  it('keeps the label as entered when the scales match', () => {
    const v = gradeView(
      { gradeLabel: '6B+', gradeScale: 'FONT', gradeIndex: 8, discipline: 'BOULDER' },
      prefs,
    );
    expect(v.display).toBe('6B+');
  });
});
