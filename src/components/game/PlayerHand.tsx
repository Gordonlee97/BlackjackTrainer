import { motion, LayoutGroup } from 'framer-motion';
import Card from './Card';
import HandTotal from './HandTotal';
import { calculatePayout } from '../../engine/payout';
import type { HandResult, HandState } from '../../engine/types';

interface PlayerHandProps {
  hand: HandState;
  isActive: boolean;
  handIndex: number;
  totalHands: number;
  showHandTotals: boolean;
  settleBounce?: boolean;
  /** Cards are locked in (stand/double/surrender) — compress and darken */
  lockedIn?: boolean;
  /** Result payoff state: 'win' brightens cards, 'lose' keeps dark, null = normal */
  resultPayoff?: 'win' | 'blackjack' | 'lose' | 'push' | null;
  /** Hide badges and payout text (e.g. during sweep animation) */
  hideOverlays?: boolean;
}

const RESULT_LABELS: Record<HandResult, string> = {
  win: 'You Win', blackjack: 'Blackjack!', lose: 'You Lose', push: 'Push', surrender: 'Surrender',
};

export default function PlayerHand({ hand, isActive, handIndex, totalHands, showHandTotals, settleBounce, lockedIn, resultPayoff, hideOverlays }: PlayerHandProps) {
  if (hand.cards.length === 0) return null;

  const showTurnMarker = isActive && !hand.isComplete;
  const payout = hand.result ? calculatePayout(hand) : 0;
  const bright = resultPayoff === 'win' || resultPayoff === 'blackjack';
  const dimmedByLock = lockedIn && !bright && resultPayoff !== 'push';

  // During split animation (1-card hands), don't dim either hand
  const isSplitAnimating = hand.isSplit && hand.cards.length === 1;
  // Once the round settles every hand lights up; a hand that busted earlier stays dimmed until then
  const waiting = !resultPayoff && !isActive && totalHands > 1 && !isSplitAnimating && hand.cards.length >= 2;
  const won = hand.result === 'win' || hand.result === 'blackjack';

  return (
    <div className={`hand ${waiting ? 'hand-waiting' : ''}`}>
      {totalHands > 1 && <p className="hand-label">Hand {handIndex + 1}</p>}

      <div className="payout-anchor">
        <LayoutGroup>
          <motion.div
            className={`card-row ${dimmedByLock ? 'card-row-locked' : ''} ${won ? 'card-row-won' : ''}`}
            animate={
              settleBounce
                ? { y: [0, -3, 0], scale: [1, 1.008, 1] }
                : lockedIn && !resultPayoff
                  ? { y: 2, scale: 0.98 }
                  : bright
                    ? { y: -4, scale: 1.02 }
                    : resultPayoff === 'lose'
                      ? { y: 2, scale: 0.98 }
                      : {}
            }
            transition={settleBounce ? { duration: 0.15, ease: 'easeOut' } : { type: 'spring', stiffness: 300, damping: 22 }}
          >
            {hand.cards.map((card, i) => (
              <Card
                key={`player-${handIndex}-${i}`}
                card={card}
                index={i}
                delay={i < 2 ? i * 0.2 : 0}
                smoothLayout
                settled={!!hand.result}
                dealId={handIndex * 10 + i}
                sweeping={hideOverlays}
                sweepDelay={i * 0.06}
              />
            ))}
          </motion.div>
        </LayoutGroup>

        {/* Stamped over the cards, so a result appearing never moves the table */}
        {hand.result && (
          <div className={`result-anchor ${hideOverlays ? 'faded' : ''}`}>
            <motion.div
              initial={{ opacity: 0, scale: 2.2, rotate: -16 }}
              animate={{ opacity: 1, scale: 1, rotate: -6 }}
              transition={{ type: 'spring', stiffness: 480, damping: 22, delay: 0.1 + handIndex * 0.12 }}
              className="result"
              data-result={hand.result}
            >
              {RESULT_LABELS[hand.result]}
            </motion.div>
          </div>
        )}

        {/* Floating payout text */}
        {payout !== 0 && !hideOverlays && (
          <motion.span
            key={`payout-${hand.result}-${hand.cards.length}`}
            initial={{ opacity: 0, y: 0, scale: 0.5 }}
            animate={{ opacity: [0, 1, 1, 0], y: 'var(--payout-rise)', scale: [0.5, 1.15, 1.1, 0.85] }}
            transition={{
              y: { duration: 2.5, ease: 'linear', delay: handIndex * 0.3 },
              scale: { duration: 2.5, ease: 'linear', times: [0, 0.08, 0.3, 1], delay: handIndex * 0.3 },
              opacity: { duration: 2.5, ease: 'linear', times: [0, 0.08, 0.65, 1], delay: handIndex * 0.3 },
            }}
            className={`payout-text ${payout > 0 ? 'payout-up' : 'payout-down'}`}
            style={totalHands <= 1 || handIndex === totalHands - 1
              ? { left: 'calc(100% + var(--space-lg))', top: '40%' }
              : handIndex === 0
                ? { right: 'calc(100% + var(--space-lg))', top: '40%' }
                : { left: '50%', bottom: 'calc(100% + var(--space-md))', transform: 'translateX(-50%)' }}
          >
            {payout > 0 ? '+' : '−'}${Math.abs(payout).toLocaleString()}
          </motion.span>
        )}
      </div>

      {/* Keeps its height with totals off, so the cards sit in the same place */}
      <div className={`hand-meta ${hideOverlays ? 'faded' : ''}`}>
        {showHandTotals && <HandTotal cards={hand.cards} />}
      </div>

      {/* Fixed-height slot for the turn marker — never changes size */}
      <div className="turn-slot">
        <div className={`turn-marker ${showTurnMarker ? '' : 'invisible'}`} aria-hidden="true" />
      </div>
    </div>
  );
}
