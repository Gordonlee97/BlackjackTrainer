import { describe, it, expect, beforeEach } from 'vitest';
import { useGameStore } from '../gameStore';
import { useCountStore } from '../countStore';
import { DEFAULT_RULES } from '../../strategy/types';
import type { RuleSet } from '../../strategy/types';
import type { Card } from '../../engine/types';

const twos = (n: number): Card[] => Array.from({ length: n }, () => ({ suit: 'spades', rank: '2', faceUp: true }));

/** Starts a game with `startRules`, then swaps in `rules` the way GameTable syncs a settings change. */
function changeRulesMidGame(startRules: Partial<RuleSet>, rules: Partial<RuleSet>, state: Partial<ReturnType<typeof useGameStore.getState>>) {
  useGameStore.getState().initGame({ ...DEFAULT_RULES, ...startRules });
  useGameStore.setState({ rules: { ...DEFAULT_RULES, ...rules }, ...state });
}

describe('gameStore — shoe size on reshuffle', () => {
  beforeEach(() => useCountStore.getState().resetCount());

  it('resizes the shoe when the deck count changed mid-game', () => {
    changeRulesMidGame({ numDecks: 8 }, { numDecks: 2 }, { shoe: twos(50) });
    useGameStore.getState().deal();

    const s = useGameStore.getState();
    expect(s.shoeSize).toBe(104);
    expect(s.shoe.length).toBe(100); // 4 cards dealt from the fresh shoe
  });

  it('does not reshuffle again on the next hand after a deck-count change', () => {
    changeRulesMidGame({ numDecks: 8 }, { numDecks: 2 }, { shoe: twos(50) });
    useGameStore.getState().deal();
    useCountStore.setState({ runningCount: 3 });

    useGameStore.setState({ phase: 'betting' });
    useGameStore.getState().deal();

    expect(useGameStore.getState().shoe.length).toBe(96);
  });

  it('resizes the shoe when leaving deviations practice', () => {
    // A drill shoe is short; once it runs low the next deal builds a normal shoe.
    changeRulesMidGame(
      { numDecks: 6, useDeviations: true, deviationsPracticeMode: true },
      { numDecks: 6 },
      { shoe: twos(5), shoeSize: 30 },
    );
    useGameStore.getState().deal();

    expect(useGameStore.getState().shoeSize).toBe(312);
  });

  it('resizes the shoe when a practice-mode redeal builds a new one', () => {
    // The all-2s shoe deals 2,2, which isn't a soft hand, so soft mode must redeal from a new shoe.
    changeRulesMidGame({ numDecks: 8 }, { numDecks: 2, practiceMode: 'soft' }, { shoe: twos(400) });
    useGameStore.getState().deal();

    expect(useGameStore.getState().shoeSize).toBe(104);
  });
});
