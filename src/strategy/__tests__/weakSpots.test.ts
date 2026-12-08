import { describe, expect, it } from 'vitest';
import { dealWeakSpot, updateSpots, validSpots } from '../weakSpots';
import type { Spot, Spots } from '../weakSpots';
import { getCorrectAction } from '../advisor';
import { DEFAULT_RULES } from '../types';
import { createShoe } from '../../engine/shoe';
import { isBlackjack } from '../../engine/hand';

const spot: Spot = { handType: 'hard', playerTotal: 16, dealerUpcard: 10 };
const missed = updateSpots({}, spot, false);

describe('updateSpots', () => {
  it('records a miss', () => {
    expect(missed).toEqual({ 'hard:16:10': { missed: 1, streak: 0 } });
  });

  it('ignores a correct answer on a hand never missed', () => {
    expect(updateSpots({}, spot, true)).toEqual({});
  });

  it('clears a spot after three correct answers in a row', () => {
    const twice = updateSpots(updateSpots(missed, spot, true), spot, true);
    expect(twice['hard:16:10']).toEqual({ missed: 1, streak: 2 });
    expect(updateSpots(twice, spot, true)).toEqual({});
  });

  it('restarts the streak on another miss', () => {
    expect(updateSpots(updateSpots(missed, spot, true), spot, false)['hard:16:10']).toEqual({ missed: 2, streak: 0 });
  });

  it('gives no credit for a count play, whose answer differs from basic strategy', () => {
    expect(updateSpots(missed, { ...spot, isDeviation: true }, true)).toEqual(missed);
  });

  it('gives no credit when the hand had fewer options than the chart assumes', () => {
    expect(updateSpots(missed, spot, true, true)).toEqual(missed);
  });

  it('still breaks the streak when a count play is missed', () => {
    const once = updateSpots(missed, spot, true);
    expect(updateSpots(once, { ...spot, isDeviation: true }, false)['hard:16:10'].streak).toBe(0);
  });

  it('does not record a missed count play, which the drill cannot recreate', () => {
    expect(updateSpots({}, { ...spot, isDeviation: true }, false)).toEqual({});
  });

  it.each<[Spot['handType'], number]>([['hard', 4], ['hard', 20], ['soft', 12], ['soft', 21]])(
    'does not record %s %i, which cannot be dealt as two cards', (handType, playerTotal) => {
      expect(updateSpots({}, { handType, playerTotal, dealerUpcard: 6 }, false)).toEqual({});
    });
});

describe('validSpots', () => {
  it('keeps good entries and drops anything else from storage', () => {
    const good = { missed: 2, streak: 1 };
    expect(validSpots({
      'pairs:8:11': good,
      'hard:99:10': good,
      'nonsense': good,
      'soft:18:6': { missed: 'x', streak: 0 },
      'soft:17:6': null,
    })).toEqual({ 'pairs:8:11': good });
    expect(validSpots(null)).toEqual({});
  });
});

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const ALL_SPOTS: [Spot['handType'], number][] = [
  ...range(5, 19).map(t => ['hard', t] as [Spot['handType'], number]),
  ...range(13, 20).map(t => ['soft', t] as [Spot['handType'], number]),
  ...range(2, 11).map(t => ['pairs', t] as [Spot['handType'], number]),
];

describe('dealWeakSpot', () => {
  it.each(ALL_SPOTS)('deals %s %i so it is graded as that chart cell', (handType, playerTotal) => {
    const rules = { ...DEFAULT_RULES, numDecks: 1 as const };
    for (let dealerUpcard = 2; dealerUpcard <= 11; dealerUpcard++) {
      const spots: Spots = { [`${handType}:${playerTotal}:${dealerUpcard}`]: { missed: 1, streak: 0 } };
      for (let i = 0; i < 5; i++) {
        const [p1, hole, p2, up] = dealWeakSpot(createShoe(1), spots);
        const advice = getCorrectAction([p1, p2], up, rules, true, true, true);
        expect([advice.handType, advice.playerTotal, advice.dealerUpcard]).toEqual([handType, playerTotal, dealerUpcard]);
        expect(isBlackjack([hole, up])).toBe(false);
      }
    }
  });

  it('only reorders the shoe', () => {
    const shoe = createShoe(2);
    const sorted = (cards: typeof shoe) => cards.map(c => `${c.rank}${c.suit}`).sort();
    expect(sorted(dealWeakSpot(shoe, missed))).toEqual(sorted(shoe));
  });
});
