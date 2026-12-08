import { motion, AnimatePresence } from 'framer-motion';
import { Plus, X } from 'lucide-react';
import { playChip } from '../../engine/sounds';
import { useAnimatedNumber } from '../../hooks/useAnimatedNumber';
import Chip from './Chip';

interface BetControlsProps {
  currentBet: number;
  balance: number;
  onBetChange: (amount: number) => void;
  onDeal: () => void;
  onAddFunds: () => void;
}

const CHIPS = [5, 25, 100, 500];
const MAX_STACK = 10;

function betToChips(amount: number): number[] {
  const chips: number[] = [];
  let remaining = amount;
  for (const denom of [...CHIPS].reverse()) {
    while (remaining >= denom) {
      chips.push(denom);
      remaining -= denom;
    }
  }
  return chips;
}

/** The betting circle on the felt: the chips wagered and their total. */
export function BetSpot({ amount }: { amount: number }) {
  const shown = useAnimatedNumber(amount);
  const chips = betToChips(amount);

  return (
    <div className="bet-spot">
      <div className="bet-ring">
        <div className="bet-stack" aria-hidden="true">
          <AnimatePresence>
            {chips.slice(0, MAX_STACK).map((value, i) => (
              <motion.div
                key={`${value}-${i}`}
                className="bet-stack-chip"
                style={{ bottom: i * 5, zIndex: i }}
                initial={{ y: 40, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: -24, opacity: 0 }}
                transition={{ type: 'spring', stiffness: 420, damping: 28 }}
              >
                <Chip value={value} />
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>
      <p className="bet-label">Your Bet</p>
      <p className="bet-amount">{amount > 0 ? `$${shown.toLocaleString()}` : '—'}</p>
      <p className={`bet-count ${chips.length > MAX_STACK ? '' : 'invisible'}`}>{chips.length} chips</p>
    </div>
  );
}

export default function BetControls({ currentBet, balance, onBetChange, onDeal, onAddFunds }: BetControlsProps) {
  const canDeal = currentBet > 0 && currentBet <= balance;
  const canClear = currentBet > 0;

  return (
    <div className="bet-controls">
      <div className="chip-rail">
        <span className="chip-rail-spacer" aria-hidden="true" />
        {CHIPS.map(value => (
          <button
            key={value}
            type="button"
            className="chip-btn"
            disabled={currentBet + value > balance}
            onClick={() => { playChip(); onBetChange(currentBet + value); }}
          >
            <Chip value={value} />
          </button>
        ))}
        {/* Stays in place when there is nothing to clear, so the chips never shift */}
        <button type="button" className={`icon-btn chip-clear ${canClear ? '' : 'invisible'}`} onClick={() => onBetChange(0)} disabled={!canClear} title="Clear bet" aria-label="Clear bet">
          <X aria-hidden="true" />
        </button>
      </div>

      <div className="deal-row">
        <button type="button" className="btn-cta" onClick={onDeal} disabled={!canDeal}>Deal</button>
        <button type="button" className="btn deal-funds" onClick={onAddFunds} aria-label="Add Funds">
          <Plus aria-hidden="true" />
          <span>Add Funds</span>
        </button>
      </div>
    </div>
  );
}
