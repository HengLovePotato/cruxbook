import { describe, expect, it } from 'vitest';
import { TABLE } from '../test/utils';
import { defaultGrade, emptyClimb, gradesOf, scalesOf } from './grades';

describe('grades', () => {
  it('lists distinct grades for a scale', () => {
    expect(gradesOf(TABLE, 'V')).toEqual(['VB', 'V0', 'V1', 'V2', 'V3', 'V4']);
    expect(gradesOf(TABLE, 'FRENCH')).toEqual(['5c', '6a']);
  });
  it('knows the scales of each discipline', () => {
    expect(scalesOf('BOULDER')).toEqual(['V', 'FONT']);
    expect(scalesOf('ROUTE')).toEqual(['YDS', 'FRENCH']);
  });
  it('picks a sensible default grade and blank form', () => {
    expect(defaultGrade(TABLE, 'V')).toBe('V3');
    expect(defaultGrade(TABLE, 'FRENCH')).toBe('6a');
    expect(emptyClimb(TABLE, { boulderScale: 'FONT', routeScale: 'YDS' }, 'l1')).toMatchObject({
      locationId: 'l1',
      discipline: 'BOULDER',
      gradeScale: 'FONT',
      grade: '6A',
    });
  });
});
