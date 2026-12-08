import type { RuleSet } from '../strategy/types';

/*
 * When one setting changes, these also change the settings that depend on it.
 * The setup page and the settings modal both use them, so the two stay in step.
 */

/** Deviations need at least 4 decks. */
export function deckCountChange(numDecks: RuleSet['numDecks']): Partial<RuleSet> {
  return numDecks < 4 ? { numDecks, useDeviations: false } : { numDecks };
}

/** Deviations are graded against the count, so turning them on shows it and needs 4+ decks. */
export function deviationsChange(on: boolean, rules: RuleSet): Partial<RuleSet> {
  if (!on) return { useDeviations: false };
  return {
    useDeviations: true,
    ...(rules.showCount === 'off' && { showCount: 'always' as const }),
    ...(rules.numDecks < 4 && { numDecks: 6 as const }),
  };
}

/** The drill needs deviations on, the count visible, and a shoe of 4+ decks. */
export function deviationsPracticeChange(on: boolean, rules: RuleSet): Partial<RuleSet> {
  if (!on) return { deviationsPracticeMode: false };
  return {
    deviationsPracticeMode: true,
    useDeviations: true,
    ...(rules.showCount === 'off' && { showCount: 'always' as const }),
    ...(rules.numDecks < 4 && { numDecks: 4 as const }),
  };
}

/**
 * Whether decisions are graded with count deviations. A stacked weak spot comes from a fresh
 * shoe, so its count means nothing and basic strategy is what's being drilled.
 */
export function gradesWithCount(rules: RuleSet, weakDeal: boolean): boolean {
  return rules.useDeviations && rules.showCount !== 'off' && !weakDeal;
}

/** Deviations can't be graded with the count hidden. */
export function showCountChange(showCount: RuleSet['showCount']): Partial<RuleSet> {
  return showCount === 'off' ? { showCount, useDeviations: false } : { showCount };
}
