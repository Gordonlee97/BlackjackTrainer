import { motion, LayoutGroup } from 'framer-motion';
import Card from './Card';
import HandTotal from './HandTotal';
import type { HandState } from '../../engine/types';

interface DealerHandProps {
  hand: HandState;
  holeCardRevealed: boolean;
  showHandTotals: boolean;
  settleBounce?: boolean;
  /** Dealer turn is active — adds dramatic shadow to card area */
  suspense?: boolean;
  /** Cards are being swept off the table */
  sweeping?: boolean;
}

export default function DealerHand({ hand, holeCardRevealed, showHandTotals, settleBounce, suspense, sweeping }: DealerHandProps) {
  if (hand.cards.length === 0) {
    return (
      <div className="hand">
        <p className="hand-label">Dealer</p>
        <div className="card-spot" aria-hidden="true">
          <span className="spot-card" />
          <span className="spot-card" />
        </div>
        <div className={`total-slot ${showHandTotals ? '' : 'hidden'}`} />
      </div>
    );
  }

  return (
    <div className="hand">
      <p className={`hand-label ${sweeping ? 'faded' : ''}`}>Dealer</p>
      <LayoutGroup>
        <motion.div
          className={`card-row ${suspense ? 'card-row-suspense' : ''}`}
          animate={
            settleBounce
              ? { y: [0, -3, 0], scale: [1, 1.008, 1] }
              : suspense
                ? { y: -2 }
                : {}
          }
          transition={
            settleBounce
              ? { duration: 0.15, ease: 'easeOut' }
              : { type: 'spring', stiffness: 200, damping: 25 }
          }
        >
          {hand.cards.map((card, i) => (
            <Card
              key={`dealer-${i}`}
              card={holeCardRevealed ? { ...card, faceUp: true } : card}
              index={i}
              delay={i < 2 ? i * 0.2 : 0}
              smoothLayout
              settled={hand.isComplete}
              dealId={100 + i}
              sweeping={sweeping}
              sweepDelay={i * 0.06}
            />
          ))}
        </motion.div>
      </LayoutGroup>
      {showHandTotals && (
        <div className={`total-slot ${sweeping ? 'faded' : ''}`}>
          <HandTotal cards={hand.cards} hideHole={!holeCardRevealed} />
        </div>
      )}
    </div>
  );
}
