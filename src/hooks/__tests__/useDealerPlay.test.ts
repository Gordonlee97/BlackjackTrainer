// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderHook, act, cleanup } from '@testing-library/react';
import { useDealerPlay } from '../useDealerPlay';
import { useGameStore } from '../../store/gameStore';
import { useCountStore } from '../../store/countStore';
import { DEFAULT_RULES } from '../../strategy/types';
import type { Card, Rank } from '../../engine/types';

const card = (rank: Rank, faceUp = true): Card => ({ suit: 'spades', rank, faceUp });
const hand = (cards: Card[], bet = 0) => ({ cards, bet, isDoubled: false, isSplit: false, isComplete: false });

// Long enough for any dealer sequence to finish
const ALL_DONE = 10_000;

/** Player stood on 18; dealer shows 10 over a hole 6 and will draw a 5 for 21. */
function standOn18AgainstDealer16() {
  useGameStore.getState().initGame(DEFAULT_RULES);
  useGameStore.setState({
    phase: 'dealer_turn',
    balance: 90, // the 10 stake was already deducted
    playerHands: [{ ...hand([card('10'), card('8')], 10), isComplete: true }],
    dealerHand: hand([card('6', false), card('10')]),
    dealerHoleCardRevealed: false,
    shoe: Array.from({ length: 20 }, () => card('5')),
  });
}

describe('useDealerPlay', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    useCountStore.getState().resetCount();
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('reveals, draws to 21 and settles the hand', () => {
    standOn18AgainstDealer16();
    renderHook(() => useDealerPlay('dealer_turn', () => {}));

    act(() => vi.advanceTimersByTime(ALL_DONE));

    const s = useGameStore.getState();
    expect(s.phase).toBe('complete');
    expect(s.dealerHand.cards.map(c => c.rank)).toEqual(['6', '10', '5']);
    expect(s.playerHands[0].result).toBe('lose');
    expect(s.balance).toBe(90);
    expect(s.message).toBe('Dealer wins, 21 against your 18');
    expect(useCountStore.getState().runningCount).toBe(2); // hole 6 and drawn 5
  });

  it('plays one card at a time rather than all at once', () => {
    standOn18AgainstDealer16();
    renderHook(() => useDealerPlay('dealer_turn', () => {}));

    act(() => vi.advanceTimersByTime(500)); // lock-in + reveal
    expect(useGameStore.getState().dealerHoleCardRevealed).toBe(true);
    expect(useGameStore.getState().dealerHand.cards).toHaveLength(2);
    expect(useGameStore.getState().phase).toBe('dealer_turn');

    act(() => vi.advanceTimersByTime(600)); // first draw lands at 1050ms
    expect(useGameStore.getState().dealerHand.cards).toHaveLength(3);
    expect(useGameStore.getState().phase).toBe('dealer_turn');

    act(() => vi.advanceTimersByTime(450)); // settles at 1500ms
    expect(useGameStore.getState().phase).toBe('complete');
  });

  it('turns suspense on while drawing and off once settled', () => {
    standOn18AgainstDealer16();
    const setSuspense = vi.fn();
    renderHook(() => useDealerPlay('dealer_turn', setSuspense));

    act(() => vi.advanceTimersByTime(ALL_DONE));

    expect(setSuspense.mock.calls).toEqual([[true], [false]]);
  });

  it('does nothing outside the dealer turn', () => {
    standOn18AgainstDealer16();
    useGameStore.setState({ phase: 'player_turn' });
    renderHook(() => useDealerPlay('player_turn', () => {}));

    act(() => vi.advanceTimersByTime(ALL_DONE));

    expect(useGameStore.getState().dealerHoleCardRevealed).toBe(false);
  });

  it('stops playing once unmounted, so a closed table is not settled later', () => {
    standOn18AgainstDealer16();
    const { unmount } = renderHook(() => useDealerPlay('dealer_turn', () => {}));

    unmount();
    act(() => vi.advanceTimersByTime(ALL_DONE));

    const s = useGameStore.getState();
    expect(s.phase).toBe('dealer_turn');
    expect(s.dealerHoleCardRevealed).toBe(false);
    expect(useCountStore.getState().runningCount).toBe(0);
  });
});
