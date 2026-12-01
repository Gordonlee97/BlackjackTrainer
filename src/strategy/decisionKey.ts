import type { HandState } from '../engine/types';

/**
 * Identifies one decision point within a round, so a decision is graded once
 * even when the player retries it. The hand count is part of the key: after a
 * split, hand 0 holds two cards again, and without it the first split-hand
 * decision would look like a retry of the pair decision.
 */
export function decisionKey(playerHands: HandState[], activeHandIndex: number): string {
  const cardCount = playerHands[activeHandIndex]?.cards.length ?? 0;
  return `${playerHands.length}-${activeHandIndex}-${cardCount}`;
}
