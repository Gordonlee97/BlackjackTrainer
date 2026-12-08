import type { StrategyAdvice } from './advisor';
import { buildForcedDeal } from './deviationDrill';
import type { Card } from '../engine/types';

/** One chart cell: the player's hand against a dealer upcard. */
export type Spot = Pick<StrategyAdvice, 'handType' | 'playerTotal' | 'dealerUpcard'>;
export interface SpotRecord { missed: number; streak: number }
/** Missed cells, keyed "handType:playerTotal:dealerUpcard". */
export type Spots = Record<string, SpotRecord>;

/** Correct answers in a row before a missed hand stops being a weak spot. */
const CLEAR_STREAK = 3;

/** Totals that two cards can make without being graded as another kind of hand. */
const DEALABLE: Record<Spot['handType'], [min: number, max: number]> = {
  hard: [5, 19],
  soft: [13, 20],
  pairs: [2, 11],
};

const within = (n: number, [min, max]: [number, number]) => Number.isInteger(n) && n >= min && n <= max;

function parseKey(key: string): Spot | null {
  const [handType, total, up] = key.split(':');
  if (!Object.hasOwn(DEALABLE, handType)) return null;
  const spot = { handType: handType as Spot['handType'], playerTotal: Number(total), dealerUpcard: Number(up) };
  return within(spot.playerTotal, DEALABLE[spot.handType]) && within(spot.dealerUpcard, [2, 11]) ? spot : null;
}

/**
 * The weak spots after one graded decision. `partial` means the hand had fewer options than the
 * chart assumes (3+ cards, a split hand, no money to double), so being right proves less.
 */
export function updateSpots(
  spots: Spots,
  advice: Spot & { isDeviation?: boolean },
  correct: boolean,
  partial = false,
): Spots {
  const key = `${advice.handType}:${advice.playerTotal}:${advice.dealerUpcard}`;
  const record = spots[key];

  if (!correct) {
    // The drill ignores the count, so a missed count play only breaks an existing streak
    if (advice.isDeviation) return record ? { ...spots, [key]: { ...record, streak: 0 } } : spots;
    if (!parseKey(key)) return spots;
    return { ...spots, [key]: { missed: (record?.missed ?? 0) + 1, streak: 0 } };
  }

  if (!record || partial || advice.isDeviation) return spots;
  const streak = record.streak + 1;
  if (streak < CLEAR_STREAK) return { ...spots, [key]: { ...record, streak } };
  return Object.fromEntries(Object.entries(spots).filter(([k]) => k !== key));
}

/** Saved weak spots come from localStorage, so anything malformed is dropped. */
export function validSpots(saved: unknown): Spots {
  if (typeof saved !== 'object' || saved === null) return {};
  const isRecord = (v: unknown) =>
    typeof v === 'object' && v !== null &&
    Number.isInteger((v as SpotRecord).missed) && Number.isInteger((v as SpotRecord).streak);
  return Object.fromEntries(Object.entries(saved).filter(([k, v]) => parseKey(k) && isRecord(v))) as Spots;
}

/** Reorders the shoe so the next deal is a random weak spot. `spots` must not be empty. */
export function dealWeakSpot(shoe: Card[], spots: Spots): Card[] {
  const keys = Object.keys(spots);
  const spot = parseKey(keys[Math.floor(Math.random() * keys.length)])!;
  const deal = buildForcedDeal({ handType: spot.handType, playerTotal: spot.playerTotal, dealerUp: spot.dealerUpcard });

  const stacked = [...shoe];
  // Engine deal order: player, hole, player, up. Swapping keeps the shoe's make-up.
  [deal.player1, deal.dealerHole, deal.player2, deal.dealerUp].forEach(({ rank }, i) => {
    const j = stacked.findIndex((card, at) => at >= i && card.rank === rank);
    [stacked[i], stacked[j]] = [stacked[j], stacked[i]];
  });
  return stacked;
}
