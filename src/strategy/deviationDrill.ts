import type { RuleSet, ChartAction } from './types';
import type { Deviation } from './deviations';
import { getDeviations } from './deviations';
import type { Card, Rank, Suit } from '../engine/types';
import { ALL_RANKS, ALL_SUITS } from '../engine/types';
import { createDeck, shuffle } from '../engine/shoe';
import { computeTrueCount, hiLoValue } from '../engine/counting';
import { isBlackjack } from '../engine/hand';

const SURRENDER_ACTIONS = new Set<ChartAction>(['Rh', 'Rs', 'Rp']);

function isApplicable(d: Deviation, rules: RuleSet): boolean {
  if (SURRENDER_ACTIONS.has(d.action) && !rules.surrenderAllowed) return false;
  if (d.onlyIfNoSurrender && rules.surrenderAllowed) return false;
  return true;
}

/**
 * Uniform-random pick of a deviation applicable under the current rules.
 * Throws if the applicable set is empty (callers should ensure `numDecks >= 4`).
 */
export function pickDeviation(rules: RuleSet): Deviation {
  const all = getDeviations(rules);
  const applicable = all.filter(d => isApplicable(d, rules));
  if (applicable.length === 0) {
    throw new Error('No applicable deviations for the given rule set');
  }
  const idx = Math.floor(Math.random() * applicable.length);
  return applicable[idx];
}

export interface TargetCount {
  targetRC: number;
  targetDecksRem: number;
}

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pickDecksRem(numDecks: number): number {
  // Choose a half-deck step in (0.5, numDecks - 0.5)
  const steps = (numDecks - 1) * 2 + 1;
  const i = randInt(0, steps - 1);
  return 0.5 + i * 0.5;
}

/**
 * Generates an internally consistent (targetRC, targetDecksRem) pair such that
 * the deviation's threshold condition is satisfied at the decision-time count.
 *
 * For TC-based deviations: ~40% of generations land exactly at the threshold
 * (borderline), ~60% overshoot by 1-3 in the triggering direction.
 *
 * For usesRunningCount deviations (BJA 0+/0-): RC is ±(1..4); TC is whatever it
 * works out to given a realistic decksRemaining.
 */
export function generateTargetCount(dev: Deviation, numDecks: number): TargetCount {
  if (dev.usesRunningCount) {
    const mag = randInt(1, 4);
    const targetRC = dev.direction === 'gte' ? mag : -mag;
    return { targetRC, targetDecksRem: pickDecksRem(numDecks) };
  }

  // Some (TC, decks remaining) pairs have no integer RC — e.g. TC -1 at half a deck — and
  // the closest RC then misses the threshold. Check each candidate and draw again if it does.
  for (let attempt = 0; attempt < MAX_TARGET_ATTEMPTS; attempt++) {
    const decksRem = pickDecksRem(numDecks);
    const targetRC = pickRCNearTC(pickDesiredTC(dev), decksRem);
    const tc = computeTrueCount(targetRC, decksRem * 52, 0);
    const meetsThreshold = dev.direction === 'gte' ? tc >= dev.threshold : tc <= dev.threshold;
    if (meetsThreshold) return { targetRC, targetDecksRem: decksRem };
  }
  throw new Error('deviationDrill.generateTargetCount: no count found that meets the threshold');
}

const MAX_TARGET_ATTEMPTS = 50;

/** ~40% land exactly on the threshold (borderline); the rest overshoot by 1-3 in the triggering direction. */
function pickDesiredTC(dev: Deviation): number {
  const overshoot = Math.random() < 0.4 ? 0 : randInt(1, 3);
  return dev.direction === 'gte' ? dev.threshold + overshoot : dev.threshold - overshoot;
}

/** A running count whose truncated TC is `desiredTC` when such a count exists, else the nearest one. */
function pickRCNearTC(desiredTC: number, decksRem: number): number {
  if (desiredTC > 0) {
    const lo = Math.ceil(desiredTC * decksRem);
    const hi = Math.ceil((desiredTC + 1) * decksRem) - 1;
    return randInt(lo, Math.max(lo, hi));
  }
  if (desiredTC < 0) {
    const hi = Math.floor(desiredTC * decksRem);
    const lo = Math.floor((desiredTC - 1) * decksRem) + 1;
    return randInt(Math.min(lo, hi), hi);
  }
  const range = Math.floor(decksRem);
  return randInt(-range, range);
}

export interface ForcedDeal {
  player1: Card;
  player2: Card;
  dealerUp: Card;
  dealerHole: Card;
}

function mkCard(rank: Rank): Card {
  const suit: Suit = ALL_SUITS[randInt(0, ALL_SUITS.length - 1)];
  return { suit, rank, faceUp: true };
}

const TEN_RANKS: Rank[] = ['10', 'J', 'Q', 'K'];

function pickRankForValue(val: number): Rank {
  if (val === 10) return TEN_RANKS[randInt(0, 3)];
  return String(val) as Rank;
}

function dealerUpcardRank(dealerUpVal: number): Rank {
  if (dealerUpVal === 11) return 'A';
  if (dealerUpVal === 10) return TEN_RANKS[randInt(0, 3)];
  return String(dealerUpVal) as Rank;
}

function pickHardPair(total: number): [Rank, Rank] {
  // Decompose `total` into two non-Ace ranks (2..10). Retry until both are valid.
  // Equal values are skipped: a pair is graded by the pairs chart, not as this hard total.
  for (let attempt = 0; attempt < 50; attempt++) {
    const a = randInt(2, Math.min(10, total - 2));
    const b = total - a;
    if (a !== b && b >= 2 && b <= 10) {
      return [pickRankForValue(a), pickRankForValue(b)];
    }
  }
  const a = Math.floor(total / 2);
  return [pickRankForValue(a), pickRankForValue(total - a)];
}

function pickSoftPair(total: number): [Rank, Rank] {
  const other = total - 11;
  if (other < 2 || other > 10) {
    throw new Error(`Cannot build soft total ${total}`);
  }
  const aceFirst = Math.random() < 0.5;
  return aceFirst ? ['A', pickRankForValue(other)] : [pickRankForValue(other), 'A'];
}

function pickPairRanks(total: number): [Rank, Rank] {
  if (total === 11) return ['A', 'A'];
  if (total === 10) {
    const r = TEN_RANKS[randInt(0, 3)];
    return [r, r];
  }
  const r = String(total) as Rank;
  return [r, r];
}

export function buildForcedDeal(dev: Pick<Deviation, 'handType' | 'playerTotal' | 'dealerUp'>): ForcedDeal {
  let r1: Rank, r2: Rank;
  switch (dev.handType) {
    case 'pairs':
      [r1, r2] = pickPairRanks(dev.playerTotal);
      break;
    case 'soft':
      [r1, r2] = pickSoftPair(dev.playerTotal);
      break;
    case 'hard':
      [r1, r2] = pickHardPair(dev.playerTotal);
      break;
  }

  const dealerUp = mkCard(dealerUpcardRank(dev.dealerUp));
  // Exclude hole cards that would give the dealer a natural: the hand would settle
  // before the player could make the deviation decision the drill exists to test.
  const holeRanks = ALL_RANKS.filter(r => !isBlackjack([mkCard(r), dealerUp]));
  const dealerHole = mkCard(holeRanks[randInt(0, holeRanks.length - 1)]);

  return {
    player1: mkCard(r1),
    player2: mkCard(r2),
    dealerUp,
    dealerHole,
  };
}

function buildShoe(numDecks: number, targetDecksRem: number, deal: ForcedDeal): Card[] {
  const totalLen = Math.round(targetDecksRem * 52) + 4;

  const pool: Card[] = [];
  for (let i = 0; i < numDecks; i++) {
    pool.push(...createDeck());
  }
  const shuffled = shuffle(pool);
  const bodyLen = Math.max(0, totalLen - 4);
  const body = shuffled.slice(0, bodyLen);

  // Engine deal order: p1, hole, p2, up
  return [
    { ...deal.player1, faceUp: true },
    { ...deal.dealerHole, faceUp: false },
    { ...deal.player2, faceUp: true },
    { ...deal.dealerUp, faceUp: true },
    ...body,
  ];
}

export interface DrillResult {
  deviation: Deviation;
  forcedDeal: ForcedDeal;
  shoe: Card[];
  preSeedRC: number;
  preSeedDecksRem: number;
  targetRC: number;
  targetDecksRem: number;
}

const MAX_CLAMP_ATTEMPTS = 20;

/**
 * Generates one full deviation drill: a deviation, a forced initial deal,
 * a seeded shoe, and matching pre-seed count state.
 *
 * Retries up to MAX_CLAMP_ATTEMPTS times if the computed pre-deal true count
 * falls outside the realistic range (|preSeedTC| > 8).
 */
export function generate(rules: RuleSet): DrillResult {
  for (let attempt = 0; attempt < MAX_CLAMP_ATTEMPTS; attempt++) {
    const deviation = pickDeviation(rules);
    const target = generateTargetCount(deviation, rules.numDecks);
    const forcedDeal = buildForcedDeal(deviation);

    const faceUpDelta =
      hiLoValue(forcedDeal.player1) +
      hiLoValue(forcedDeal.player2) +
      hiLoValue(forcedDeal.dealerUp);

    const preSeedRC = target.targetRC - faceUpDelta;
    const preSeedDecksRem = target.targetDecksRem + 4 / 52;

    const preSeedTC = Math.trunc(preSeedRC / preSeedDecksRem);
    if (Math.abs(preSeedTC) > 8) continue;

    const shoe = buildShoe(rules.numDecks, target.targetDecksRem, forcedDeal);

    return {
      deviation,
      forcedDeal,
      shoe,
      preSeedRC,
      preSeedDecksRem,
      targetRC: target.targetRC,
      targetDecksRem: target.targetDecksRem,
    };
  }
  throw new Error('deviationDrill.generate: sanity clamp exhausted');
}
