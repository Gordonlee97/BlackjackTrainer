import type { Card } from '../../engine/types';
import { handValue, isBust } from '../../engine/hand';

interface HandTotalProps {
  cards: Card[];
  hideHole?: boolean;
}

export default function HandTotal({ cards, hideHole }: HandTotalProps) {
  if (cards.length === 0) return null;

  const visibleCards = hideHole ? cards.filter(c => c.faceUp) : cards;
  if (visibleCards.length === 0) return null;

  const hv = handValue(visibleCards);
  const bust = isBust(visibleCards);

  let display: string;
  if (bust) {
    display = `Bust (${hv.total})`;
  } else if (hv.isSoft && hv.total < 21) {
    // Show both values for a soft hand; a soft 21 is just 21.
    display = `${hv.total - 10} / ${hv.total}`;
  } else {
    display = String(hv.total);
  }

  return (
    <span className="total" data-state={bust ? 'bust' : hv.total === 21 ? 'max' : 'normal'}>
      {display}
    </span>
  );
}
