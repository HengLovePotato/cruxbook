import { describe, expect, it } from 'vitest';
import {
  convertGrade,
  disciplineOfScale,
  GradeError,
  gradeIndex,
  gradeLabel,
  gradeRank,
  gradesOf,
  gradeTable,
  indexOfRank,
  normaliseGrade,
} from './grades.js';

describe('grades', () => {
  it('knows which discipline a scale belongs to', () => {
    expect(disciplineOfScale('V')).toBe('BOULDER');
    expect(disciplineOfScale('FONT')).toBe('BOULDER');
    expect(disciplineOfScale('YDS')).toBe('ROUTE');
    expect(disciplineOfScale('FRENCH')).toBe('ROUTE');
  });

  it('lists distinct grades easiest first', () => {
    const v = gradesOf('V');
    expect(v[0]).toBe('VB');
    expect(v.at(-1)).toBe('V17');
    expect(new Set(v).size).toBe(v.length);
    expect(gradesOf('FONT')).toContain('7A+');
    expect(gradesOf('YDS')).toContain('5.12a');
  });

  it('normalises case and whitespace per scale', () => {
    expect(normaliseGrade('V', ' v4 ')).toBe('V4');
    expect(normaliseGrade('FONT', '6b+')).toBe('6B+');
    expect(normaliseGrade('FRENCH', '7A+')).toBe('7a+');
    expect(normaliseGrade('YDS', '5.11 A')).toBe('5.11a');
  });

  it('indexes a V grade at the easiest Font grade it covers', () => {
    expect(gradeIndex('V', 'V3')).toBe(gradeIndex('FONT', '6A'));
    expect(gradeIndex('FONT', '6A+')).toBe(gradeIndex('FONT', '6A') + 1);
  });

  it('converts between boulder scales', () => {
    expect(convertGrade('FONT', '7A', 'V')).toBe('V6');
    expect(convertGrade('FONT', '6B+', 'V')).toBe('V4');
    expect(convertGrade('V', 'V8', 'FONT')).toBe('7B');
  });

  it('converts between route scales one-to-one', () => {
    expect(convertGrade('FRENCH', '6a', 'YDS')).toBe('5.10b');
    expect(convertGrade('YDS', '5.12a', 'FRENCH')).toBe('7a+');
    for (const label of gradesOf('FRENCH')) {
      expect(convertGrade('YDS', convertGrade('FRENCH', label, 'YDS'), 'FRENCH')).toBe(label);
    }
  });

  it('rejects unknown grades and cross-discipline conversions', () => {
    expect(() => gradeIndex('V', 'V20')).toThrow(GradeError);
    expect(() => gradeIndex('FRENCH', '5.10a')).toThrow(/not a FRENCH grade/);
    expect(() => convertGrade('V', 'V3', 'YDS')).toThrow(/Cannot convert/);
    expect(() => gradeLabel('V', 99)).toThrow(GradeError);
  });

  it('ranks indexes within a coarser scale', () => {
    const i6a = gradeIndex('FONT', '6A');
    const i6aPlus = gradeIndex('FONT', '6A+');
    expect(gradeRank('V', i6a)).toBe(gradeRank('V', i6aPlus));
    expect(gradeRank('FONT', i6aPlus)).toBe(gradeRank('FONT', i6a) + 1);
    expect(indexOfRank('V', gradeRank('V', i6aPlus))).toBe(i6a);
    expect(() => indexOfRank('V', 100)).toThrow(GradeError);
  });

  it('serves a complete conversion table', () => {
    const t = gradeTable();
    expect(t.BOULDER[0]).toEqual({ index: 0, FONT: '3', V: 'VB' });
    expect(t.ROUTE.find((r) => r.FRENCH === '8a')?.YDS).toBe('5.13b');
  });
});
