import { describe, expect, it } from 'vitest';
import { fadePasses } from './fadeCompositor';

describe('fadePasses', () => {
  it('draws once when nothing is mid-fade', () => {
    expect(fadePasses([1, 0, 1])).toEqual([{ on: [true, false, true], weight: 1 }]);
  });

  it('gives each layer exactly its own share of the frame', () => {
    const amounts = [0.3, 0.8, 0.3, 1];
    const passes = fadePasses(amounts);
    expect(passes).toHaveLength(3);
    amounts.forEach((a, i) => {
      const share = passes.reduce((sum, p) => sum + (p.on[i] ? p.weight : 0), 0);
      expect(share).toBeCloseTo(a);
    });
    expect(passes.reduce((sum, p) => sum + p.weight, 0)).toBeCloseTo(1);
  });
});
