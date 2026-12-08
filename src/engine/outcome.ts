import { handValue, isBlackjack, isBust } from './hand';
import type { Card, HandResult, HandState } from './types';

// Split hands can't surrender or be a blackjack, so these are all a tally needs
const TALLY: [HandResult, string][] = [['win', 'won'], ['lose', 'lost'], ['push', 'pushed']];

/** The line shown between the hands once a round settles: who won, and by what. */
export function describeOutcome(hands: HandState[], dealerCards: Card[]): string {
  const dealer = handValue(dealerCards).total;
  const dealerBusts = isBust(dealerCards);

  if (hands.length > 1) {
    if (hands.every(h => isBust(h.cards))) return 'All your hands bust. Dealer wins';
    const tally = TALLY
      .map(([result, word]) => ({ word, count: hands.filter(h => h.result === result).length }))
      .filter(t => t.count > 0)
      .map(t => `${t.count} ${t.word}`)
      .join(', ');
    return `${dealerBusts ? `Dealer busts with ${dealer}` : `Dealer's ${dealer}`}: ${tally}`;
  }

  const [hand] = hands;
  const player = handValue(hand.cards).total;
  const dealerNatural = isBlackjack(dealerCards);

  if (hand.result === 'surrender') return `You surrendered. Dealer had ${dealer}`;
  if (hand.result === 'blackjack') return 'Blackjack! You win!';
  if (isBust(hand.cards)) return `You bust with ${player}. Dealer wins`;
  if (dealerNatural) return hand.result === 'push' ? 'Push — both have Blackjack' : `Dealer's Blackjack beats your ${player}`;
  if (dealerBusts) return `Dealer busts with ${dealer}. You win!`;
  if (hand.result === 'win') return `You win, ${player} against dealer's ${dealer}`;
  if (hand.result === 'lose') return `Dealer wins, ${dealer} against your ${player}`;
  return `Push: you both have ${dealer}`;
}
