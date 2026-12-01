import { describe, it, expect } from 'vitest';
import { deckCountChange, deviationsChange, deviationsPracticeChange, showCountChange } from '../ruleChanges';
import { DEFAULT_RULES } from '../../strategy/types';
import type { RuleSet } from '../../strategy/types';

const rules = (overrides: Partial<RuleSet> = {}): RuleSet => ({ ...DEFAULT_RULES, ...overrides });

describe('rule changes that keep dependent settings valid', () => {
  it('turns deviations off below 4 decks', () => {
    expect(deckCountChange(2)).toEqual({ numDecks: 2, useDeviations: false });
    expect(deckCountChange(6)).toEqual({ numDecks: 6 });
  });

  it('turning deviations on shows the count and moves to 6 decks from a short shoe', () => {
    expect(deviationsChange(true, rules({ showCount: 'off', numDecks: 2 })))
      .toEqual({ useDeviations: true, showCount: 'always', numDecks: 6 });
    expect(deviationsChange(true, rules({ showCount: 'hover', numDecks: 8 })))
      .toEqual({ useDeviations: true });
  });

  it('turning deviations off changes nothing else', () => {
    expect(deviationsChange(false, rules({ showCount: 'off', numDecks: 2 }))).toEqual({ useDeviations: false });
  });

  it('turning deviations practice on enables deviations, shows the count and moves to 4 decks from a short shoe', () => {
    expect(deviationsPracticeChange(true, rules({ showCount: 'off', numDecks: 1 })))
      .toEqual({ deviationsPracticeMode: true, useDeviations: true, showCount: 'always', numDecks: 4 });
    expect(deviationsPracticeChange(true, rules({ showCount: 'always', numDecks: 8 })))
      .toEqual({ deviationsPracticeMode: true, useDeviations: true });
  });

  it('turning deviations practice off changes nothing else', () => {
    expect(deviationsPracticeChange(false, rules())).toEqual({ deviationsPracticeMode: false });
  });

  it('hiding the count turns deviations off', () => {
    expect(showCountChange('off')).toEqual({ showCount: 'off', useDeviations: false });
    expect(showCountChange('hover')).toEqual({ showCount: 'hover' });
  });
});
