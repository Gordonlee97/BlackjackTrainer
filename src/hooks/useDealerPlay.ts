import { useEffect } from 'react';
import { useGameStore, playDealerSteps } from '../store/gameStore';
import { useCountStore } from '../store/countStore';
import { playCardSlide } from '../engine/sounds';
import type { GamePhase } from '../engine/types';

// Lock-in pause before the dealer starts
const LOCK_IN_PAUSE = 350;
// Delay before the hole card flips after the lock-in
const REVEAL_DELAY = 150;
// Base draw interval, escalating per card up to MAX_DRAW
const BASE_DRAW = 550;
const DRAW_ESCALATION = 80;
const MAX_DRAW = 800;
const SETTLE_DELAY = 450;

/**
 * Plays the dealer's turn with suspense: lock-in pause → reveal → escalating draws → settle.
 * `setSuspense` drives the table's suspense visuals while the dealer draws.
 */
export function useDealerPlay(phase: GamePhase, setSuspense: (on: boolean) => void) {
  useEffect(() => {
    if (phase !== 'dealer_turn') return;

    const steps = playDealerSteps(useGameStore.getState());
    const timers: ReturnType<typeof setTimeout>[] = [];
    let delay = LOCK_IN_PAUSE + REVEAL_DELAY;

    timers.push(setTimeout(() => setSuspense(true), LOCK_IN_PAUSE));

    steps.forEach((step, i) => {
      const isLast = i === steps.length - 1;

      timers.push(setTimeout(() => {
        useGameStore.setState(step.state);
        if (step.countCards.length > 0) {
          useCountStore.getState().updateCount(step.countCards);
        }
        if (isLast) setSuspense(false);
        else playCardSlide();
      }, delay));

      if (isLast) return;
      if (i === 0) delay += BASE_DRAW;
      else if (i === steps.length - 2) delay += SETTLE_DELAY;
      else delay += Math.min(BASE_DRAW + i * DRAW_ESCALATION, MAX_DRAW);
    });

    return () => timers.forEach(clearTimeout);
  }, [phase, setSuspense]);
}
