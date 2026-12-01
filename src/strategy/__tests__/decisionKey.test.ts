import { describe, it, expect } from 'vitest';
import { decisionKey } from '../decisionKey';
import type { Card, HandState, Rank } from '../../engine/types';

const c = (rank: Rank): Card => ({ suit: 'spades', rank, faceUp: true });
const hand = (ranks: Rank[], isSplit = false): HandState =>
  ({ cards: ranks.map(c), bet: 25, isDoubled: false, isSplit, isComplete: false });

describe('decisionKey', () => {
  it('tells the pre-split pair apart from the first split hand', () => {
    const beforeSplit = decisionKey([hand(['8', '8'])], 0);
    const firstSplitHand = decisionKey([hand(['8', '3'], true), hand(['8', '9'], true)], 0);
    expect(firstSplitHand).not.toBe(beforeSplit);
  });

  it('tells a resplit hand apart from the split hand it came from', () => {
    const afterSplit = decisionKey([hand(['8', '8'], true), hand(['8', '9'], true)], 0);
    const afterResplit = decisionKey([hand(['8', '2'], true), hand(['8', '5'], true), hand(['8', '9'], true)], 0);
    expect(afterResplit).not.toBe(afterSplit);
  });

  it('stays the same for repeated attempts at one decision', () => {
    const hands = [hand(['10', '6'])];
    expect(decisionKey(hands, 0)).toBe(decisionKey(hands, 0));
  });

  it('changes after a hit', () => {
    expect(decisionKey([hand(['5', '6', '2'])], 0)).not.toBe(decisionKey([hand(['5', '6'])], 0));
  });
});
