import { describe, expect, it } from 'vitest';
import { isSnowSeason } from './season';

describe('isSnowSeason', () => {
  it('runs from 1 December to the end of February, leap years included', () => {
    for (const d of [new Date(2026, 11, 1), new Date(2027, 0, 15), new Date(2027, 1, 28), new Date(2028, 1, 29)]) {
      expect(isSnowSeason(d)).toBe(true);
    }
    for (const d of [new Date(2026, 10, 30), new Date(2027, 2, 1), new Date(2027, 6, 1)]) {
      expect(isSnowSeason(d)).toBe(false);
    }
  });
});
