import { beforeEach, describe, expect, it } from 'vitest';
import { useGameStore } from '../gameStore';
import { useStatsStore } from '../statsStore';
import { gradesWithCount } from '../ruleChanges';
import { mergePersistedSettings, useSettingsStore } from '../settingsStore';
import { DEFAULT_RULES } from '../../strategy/types';
import type { RuleSet } from '../../strategy/types';
import { handValue } from '../../engine/hand';
import { RANK_VALUES } from '../../engine/types';

const rules: RuleSet = { ...DEFAULT_RULES, numDecks: 2, practiceMode: 'weak' };
const advice = { handType: 'hard' as const, playerTotal: 16, dealerUpcard: 10 };

function dealOnce() {
  useGameStore.getState().initGame(rules);
  useGameStore.getState().deal();
  return useGameStore.getState();
}

describe('weak spots', () => {
  beforeEach(() => useStatsStore.getState().reset());

  it('are recorded with each graded decision and cleared by a stats reset', () => {
    useStatsStore.getState().recordDecision(false, advice);
    expect(useStatsStore.getState().spots).toEqual({ 'hard:16:10': { missed: 1, streak: 0 } });
    useStatsStore.getState().reset();
    expect(useStatsStore.getState().spots).toEqual({});
  });

  it('are what the Weak Spots practice mode deals', () => {
    useStatsStore.getState().recordDecision(false, advice);
    for (let i = 0; i < 20; i++) {
      const s = dealOnce();
      expect(handValue(s.playerHands[0].cards).total).toBe(16);
      expect(RANK_VALUES[s.dealerHand.cards[1].rank]).toBe(10);
      expect(s.shoe).toHaveLength(100);
    }
  });

  it('leave dealing random when nothing has been missed', () => {
    const totals = new Set(Array.from({ length: 30 }, () => handValue(dealOnce().playerHands[0].cards).total));
    expect(totals.size).toBeGreaterThan(1);
  });

  it('are not drilled when a split or double is unaffordable, and the table says why', () => {
    useStatsStore.getState().recordDecision(false, advice);
    const messages = new Set<string>();
    const totals = new Set<number>();
    for (let i = 0; i < 30; i++) {
      useGameStore.getState().initGame(rules);
      useGameStore.setState({ balance: 40, currentBet: 25 });
      useGameStore.getState().deal();
      totals.add(handValue(useGameStore.getState().playerHands[0].cards).total);
      messages.add(useGameStore.getState().message);
    }
    expect(totals.size).toBeGreaterThan(1);
    expect([...messages]).toEqual(['Lower your bet to drill weak spots']);
  });

  it('ignore the count only for a hand the drill actually stacked', () => {
    const counting: RuleSet = { ...rules, useDeviations: true, showCount: 'always' };
    const dealWith = (balance: number) => {
      useGameStore.getState().initGame(counting);
      useGameStore.setState({ balance, currentBet: 25 });
      useGameStore.getState().deal();
      return gradesWithCount(counting, useGameStore.getState().weakDeal);
    };

    expect(dealWith(1000)).toBe(true); // nothing missed: a normal deal, with a real count
    useStatsStore.getState().recordDecision(false, advice);
    expect(dealWith(40)).toBe(true);   // can't cover a double: a normal deal
    expect(dealWith(1000)).toBe(false);
  });

  it('leave count grading alone when the count is hidden or deviations are off', () => {
    expect(gradesWithCount({ ...rules, useDeviations: true, showCount: 'off' }, false)).toBe(false);
    expect(gradesWithCount({ ...rules, useDeviations: false, showCount: 'always' }, false)).toBe(false);
  });

  it('keep the saved practice mode across a reload', () => {
    const merged = mergePersistedSettings({ rules: { practiceMode: 'weak' } }, useSettingsStore.getState());
    expect(merged.rules.practiceMode).toBe('weak');
  });
});
