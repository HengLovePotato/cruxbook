import { describe, expect, it } from 'vitest';
import { gradeIndex } from './grades.js';
import { buildPyramid, type PyramidSend } from './pyramid.js';

const v = (label: string, style: PyramidSend['style'] = 'REDPOINT'): PyramidSend => ({
  gradeIndex: gradeIndex('V', label),
  style,
});

describe('buildPyramid', () => {
  it('suggests logging when there are no sends', () => {
    const p = buildPyramid('V', []);
    expect(p.totalSends).toBe(0);
    expect(p.maxGrade).toBeNull();
    expect(p.targetGrade).toBe('VB');
    expect(p.advice).toMatch(/No sends/);
  });

  it('targets one grade above the hardest send and lists the gaps', () => {
    const p = buildPyramid('V', [v('V4'), v('V3'), v('V3', 'FLASH'), v('V2'), v('V2')]);
    expect(p.maxGrade).toBe('V4');
    expect(p.targetGrade).toBe('V5');
    expect(p.levels.map((l) => [l.grade, l.target, l.sends, l.missing])).toEqual([
      ['V5', 1, 0, 1],
      ['V4', 2, 1, 1],
      ['V3', 4, 2, 2],
      ['V2', 8, 2, 6],
    ]);
    expect(p.levels[2]!.byStyle).toEqual({ ONSIGHT: 0, FLASH: 1, REDPOINT: 1 });
    expect(p.ready).toBe(false);
    expect(p.advice).toBe('To support a V5 project, add 1 more V4, 2 more V3, 6 more V2.');
  });

  it('is ready when every level below the target is full', () => {
    const sends = [
      ...Array.from({ length: 2 }, () => v('V4')),
      ...Array.from({ length: 4 }, () => v('V3')),
      ...Array.from({ length: 8 }, () => v('V2')),
    ];
    const p = buildPyramid('V', sends);
    expect(p.ready).toBe(true);
    expect(p.advice).toMatch(/Start projecting V5/);
  });

  it('ignores repeats and attempts', () => {
    const p = buildPyramid('V', [v('V6', 'REPEAT'), v('V6', 'ATTEMPT'), v('V1')]);
    expect(p.totalSends).toBe(1);
    expect(p.maxGrade).toBe('V1');
  });

  it('groups Font steps under one V grade and honours an explicit target', () => {
    const sends = [
      { gradeIndex: gradeIndex('FONT', '6A'), style: 'FLASH' as const },
      { gradeIndex: gradeIndex('FONT', '6A+'), style: 'REDPOINT' as const },
    ];
    expect(buildPyramid('V', sends).levels[1]).toMatchObject({ grade: 'V3', sends: 2 });
    const font = buildPyramid('FONT', sends, 6);
    expect(font.targetGrade).toBe('6A+');
    expect(font.levels[0]!.sends).toBe(1);
  });

  it('stops at the easiest grade', () => {
    const p = buildPyramid('V', [v('VB')]);
    expect(p.levels.map((l) => l.grade)).toEqual(['V0', 'VB']);
  });
});
