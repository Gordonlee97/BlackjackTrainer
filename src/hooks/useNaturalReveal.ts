import { useEffect } from 'react';
import { useGameStore } from '../store/gameStore';
import type { NaturalInfo } from '../store/gameStore';
import { useCountStore } from '../store/countStore';
import { calculatePayout } from '../engine/payout';
import { describeOutcome } from '../engine/outcome';
import type { GamePhase } from '../engine/types';

// Let the deal animation land before the hole card flips
const REVEAL_AT = 1200;
// Let the flip animation play before the hand settles
const SETTLE_AT = 2000;

/** Dramatic natural reveal: the cards deal normally, then the hole card flips, then the hand settles. */
export function useNaturalReveal(phase: GamePhase, pendingNatural: NaturalInfo | null) {
  useEffect(() => {
    if (phase !== 'dealing' || !pendingNatural) return;

    const { dealerHasNatural, playerHasNatural } = pendingNatural;
    const timers: ReturnType<typeof setTimeout>[] = [];

    timers.push(setTimeout(() => {
      const s = useGameStore.getState();
      const revealedCards = s.dealerHand.cards.map(c => ({ ...c, faceUp: true }));
      useGameStore.setState({
        dealerHoleCardRevealed: true,
        dealerHand: { ...s.dealerHand, cards: revealedCards },
      });
      useCountStore.getState().updateCount([s.dealerHand.cards[0]]); // the hole card
    }, REVEAL_AT));

    timers.push(setTimeout(() => {
      const s = useGameStore.getState();
      const result = playerHasNatural ? (dealerHasNatural ? 'push' as const : 'blackjack' as const) : 'lose' as const;
      const settledPlayer = { ...s.playerHands[0], isComplete: true, result };
      const payout = calculatePayout(settledPlayer);

      useGameStore.setState({
        playerHands: [settledPlayer],
        dealerHand: { ...s.dealerHand, isComplete: true },
        balance: s.balance + settledPlayer.bet + payout,
        phase: 'complete',
        pendingNatural: null,
        message: describeOutcome([settledPlayer], s.dealerHand.cards),
      });
    }, SETTLE_AT));

    return () => timers.forEach(clearTimeout);
  }, [phase, pendingNatural]);
}
