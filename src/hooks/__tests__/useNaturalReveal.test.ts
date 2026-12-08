// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderHook, act, cleanup } from '@testing-library/react';
import { useNaturalReveal } from '../useNaturalReveal';
import { useGameStore } from '../../store/gameStore';
import type { NaturalInfo } from '../../store/gameStore';
import { useCountStore } from '../../store/countStore';
import { DEFAULT_RULES } from '../../strategy/types';
import type { Card, Rank } from '../../engine/types';

const card = (rank: Rank, faceUp = true): Card => ({ suit: 'spades', rank, faceUp });
const hand = (cards: Card[], bet = 0) => ({ cards, bet, isDoubled: false, isSplit: false, isComplete: false });

const REVEAL_AT = 1200;
const SETTLE_AT = 2000;

/** A dealt hand with a natural pending: the hole card (dealer card 0) is still face down. */
function dealNatural(player: Rank[], dealerHole: Rank, dealerUp: Rank) {
  useGameStore.getState().initGame(DEFAULT_RULES);
  useGameStore.setState({
    phase: 'dealing',
    balance: 90, // the 10 stake was already deducted
    playerHands: [hand(player.map(r => card(r)), 10)],
    dealerHand: hand([card(dealerHole, false), card(dealerUp)]),
    dealerHoleCardRevealed: false,
  });
}

function renderReveal(natural: NaturalInfo) {
  return renderHook(() => useNaturalReveal('dealing', natural));
}

describe('useNaturalReveal', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    useCountStore.getState().resetCount();
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('flips the hole card and counts it before settling', () => {
    dealNatural(['A', 'K'], '5', '9');
    renderReveal({ playerHasNatural: true, dealerHasNatural: false });

    act(() => vi.advanceTimersByTime(REVEAL_AT));

    const s = useGameStore.getState();
    expect(s.dealerHoleCardRevealed).toBe(true);
    expect(s.dealerHand.cards.every(c => c.faceUp)).toBe(true);
    expect(useCountStore.getState().runningCount).toBe(1); // the hole 5 only
    expect(s.phase).toBe('dealing');
  });

  it('pays a player blackjack 3:2', () => {
    dealNatural(['A', 'K'], '5', '9');
    renderReveal({ playerHasNatural: true, dealerHasNatural: false });

    act(() => vi.advanceTimersByTime(SETTLE_AT));

    const s = useGameStore.getState();
    expect(s.phase).toBe('complete');
    expect(s.pendingNatural).toBeNull();
    expect(s.playerHands[0].result).toBe('blackjack');
    expect(s.balance).toBe(90 + 10 + 15);
    expect(s.message).toBe('Blackjack! You win!');
  });

  it('returns the stake when both have blackjack', () => {
    dealNatural(['A', 'K'], 'K', 'A');
    renderReveal({ playerHasNatural: true, dealerHasNatural: true });

    act(() => vi.advanceTimersByTime(SETTLE_AT));

    const s = useGameStore.getState();
    expect(s.playerHands[0].result).toBe('push');
    expect(s.balance).toBe(100);
  });

  it('takes the stake when only the dealer has blackjack', () => {
    dealNatural(['10', '8'], 'K', 'A');
    renderReveal({ playerHasNatural: false, dealerHasNatural: true });

    act(() => vi.advanceTimersByTime(SETTLE_AT));

    const s = useGameStore.getState();
    expect(s.playerHands[0].result).toBe('lose');
    expect(s.balance).toBe(90);
    expect(s.message).toBe("Dealer's Blackjack beats your 18");
    expect(useCountStore.getState().runningCount).toBe(-1); // the hole K only
  });

  it('does nothing once unmounted, so a closed table is not settled later', () => {
    dealNatural(['A', 'K'], '5', '9');
    const { unmount } = renderReveal({ playerHasNatural: true, dealerHasNatural: false });

    unmount();
    act(() => vi.advanceTimersByTime(SETTLE_AT));

    const s = useGameStore.getState();
    expect(s.phase).toBe('dealing');
    expect(s.dealerHoleCardRevealed).toBe(false);
    expect(s.balance).toBe(90);
    expect(useCountStore.getState().runningCount).toBe(0);
  });
});
