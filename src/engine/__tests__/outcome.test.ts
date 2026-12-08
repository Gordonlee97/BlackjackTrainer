import { expect, test } from 'vitest';
import { describeOutcome } from '../outcome';
import type { Card, HandResult, HandState, Rank } from '../types';

const cards = (...ranks: Rank[]): Card[] => ranks.map(rank => ({ rank, suit: 'spades', faceUp: true }));
const hand = (result: HandResult, ...ranks: Rank[]): HandState =>
  ({ cards: cards(...ranks), bet: 10, isDoubled: false, isSplit: false, isComplete: true, result });

test.each<[string, HandState, Rank[], string]>([
  ['dealer wins', hand('lose', '10', '7'), ['J', '8'], 'Dealer wins, 18 against your 17'],
  ['player wins', hand('win', '10', '9'), ['J', '8'], "You win, 19 against dealer's 18"],
  ['push', hand('push', '10', '8'), ['J', '8'], 'Push: you both have 18'],
  ['dealer busts', hand('win', '10', '7'), ['J', '6', '8'], 'Dealer busts with 24. You win!'],
  ['player busts', hand('lose', '10', '6', '8'), ['J', '8'], 'You bust with 24. Dealer wins'],
  ['surrender', hand('surrender', '10', '6'), ['J', '8'], 'You surrendered. Dealer had 18'],
  ['player blackjack', hand('blackjack', 'A', 'K'), ['J', '8'], 'Blackjack! You win!'],
  ['both blackjack', hand('push', 'A', 'K'), ['A', 'Q'], 'Push — both have Blackjack'],
  ['dealer blackjack', hand('lose', '10', '5'), ['A', 'Q'], "Dealer's Blackjack beats your 15"],
])('%s', (_name, player, dealer, message) => {
  expect(describeOutcome([player], cards(...dealer))).toBe(message);
});

test('split hands are tallied against the dealer total', () => {
  const hands = [hand('win', '10', '9'), hand('lose', '10', '7')];
  expect(describeOutcome(hands, cards('J', '8'))).toBe("Dealer's 18: 1 won, 1 lost");
});

test('a tied split hand reads as pushed', () => {
  const hands = [hand('win', '10', '9'), hand('push', '10', '8')];
  expect(describeOutcome(hands, cards('J', '8'))).toBe("Dealer's 18: 1 won, 1 pushed");
});

test('split hands against a dealer bust', () => {
  const hands = [hand('win', '10', '9'), hand('win', '10', '7')];
  expect(describeOutcome(hands, cards('J', '6', '8'))).toBe('Dealer busts with 24: 2 won');
});

test('when every split hand busts the dealer total is not the story', () => {
  const hands = [hand('lose', '10', '6', '8'), hand('lose', '10', '5', '9')];
  expect(describeOutcome(hands, cards('J', '8'))).toBe('All your hands bust. Dealer wins');
});
