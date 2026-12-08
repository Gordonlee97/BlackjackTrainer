import { motion } from 'framer-motion';
import type { BetEvaluation } from '../../strategy/betSpread';

interface Props {
  betTimeTC: number;
  decisionTC: number | null;
  evaluation: BetEvaluation;
}

function formatTC(tc: number): string {
  if (tc > 0) return `+${tc}`;
  return String(tc);
}

const VERDICT_ICONS: Record<BetEvaluation['verdict'], string> = { ok: '✓', low: '↓', high: '↑' };

export function BetSpreadFeedback({ betTimeTC, decisionTC, evaluation }: Props) {
  const { recommended, actualUnits, verdict } = evaluation;
  const recText = recommended.min === recommended.max
    ? `${recommended.min}u`
    : `${recommended.min}-${recommended.max}u`;

  const tcDelta = decisionTC != null && decisionTC !== betTimeTC;

  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.15, ease: 'linear' }}
      className="bet-feedback"
      data-verdict={verdict}
    >
      Bet at TC {formatTC(betTimeTC)} • rec {recText} • you bet {actualUnits}u {VERDICT_ICONS[verdict]}
      {tcDelta && <span className="bet-feedback-delta">— decided at TC {formatTC(decisionTC!)}</span>}
    </motion.div>
  );
}
