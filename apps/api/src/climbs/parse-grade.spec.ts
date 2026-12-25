import { UnprocessableEntityException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { parseGrade } from './climbs.service.js';

describe('parseGrade', () => {
  it('returns the stored grade columns', () => {
    expect(parseGrade('BOULDER', 'FONT', ' 7a+ ')).toEqual({
      gradeScale: 'FONT',
      gradeLabel: '7A+',
      gradeIndex: 12,
    });
    expect(parseGrade('ROUTE', 'YDS', '5.12A')).toMatchObject({ gradeLabel: '5.12a' });
  });

  it('rejects a scale from the other discipline', () => {
    expect(() => parseGrade('ROUTE', 'V', 'V3')).toThrow(UnprocessableEntityException);
    expect(() => parseGrade('ROUTE', 'V', 'V3')).toThrow(/Use YDS or FRENCH/);
  });

  it('turns unknown grades into 422s', () => {
    expect(() => parseGrade('BOULDER', 'V', 'V99')).toThrow(UnprocessableEntityException);
  });
});
