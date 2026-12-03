import { CircleX, TriangleAlert } from 'lucide-react';
import Modal from '../shared/Modal';
import type { FinalAction } from '../../strategy/types';
import { getExplanation, getDeviationExplanation } from '../../strategy/explanations';

interface StrategyModalProps {
  isOpen: boolean;
  playerAction: FinalAction;
  correctAction: FinalAction;
  handType: 'hard' | 'soft' | 'pairs';
  playerTotal: number;
  dealerUpcard: number;
  isDeviation?: boolean;
  deviationThreshold?: number;
  deviationDirection?: 'gte' | 'lte';
  deviationUsesRunningCount?: boolean;
  onClose: () => void;
  onForceCorrect?: () => void;
  onPlayAnyways?: () => void;
  blockMode: boolean;
}

const ACTION_LABELS: Record<FinalAction, string> = {
  HIT: 'Hit',
  STAND: 'Stand',
  DOUBLE: 'Double Down',
  SPLIT: 'Split',
  SURRENDER: 'Surrender',
};

function handTypeLabel(handType: string, total: number): string {
  if (handType === 'pairs') return `Pair of ${total === 11 ? 'Aces' : total + 's'}`;
  if (handType === 'soft') return `Soft ${total}`;
  return `Hard ${total}`;
}

export default function StrategyModal({
  isOpen,
  playerAction,
  correctAction,
  handType,
  playerTotal,
  dealerUpcard,
  isDeviation,
  deviationThreshold,
  deviationDirection,
  deviationUsesRunningCount,
  onClose,
  onForceCorrect,
  onPlayAnyways,
  blockMode,
}: StrategyModalProps) {
  const explanation = isDeviation && deviationThreshold != null && deviationDirection
    ? getDeviationExplanation({ handType, playerTotal, dealerUpcard, threshold: deviationThreshold, direction: deviationDirection, usesRunningCount: deviationUsesRunningCount })
    : getExplanation({ correctAction, playerAction, handType, playerTotal, dealerUpcard });

  const dealerLabel = dealerUpcard === 11 ? 'Ace' : String(dealerUpcard);
  const Icon = blockMode ? TriangleAlert : CircleX;

  return (
    <Modal
      isOpen={isOpen}
      label={blockMode ? 'Not quite right' : 'Wrong play'}
      onClose={!blockMode ? onClose : undefined}
      initialFocus="[data-primary]"
      width="min(94vw, 520px)"
    >
      <div className="verdict">
        <span className="verdict-icon" data-tone={blockMode ? 'warn' : 'bad'}><Icon aria-hidden="true" /></span>
        <h2 className="modal-title">{blockMode ? 'Not Quite Right' : 'Wrong Play'}</h2>
        <p className="modal-subtitle">{handTypeLabel(handType, playerTotal)} vs Dealer {dealerLabel}</p>
        {isDeviation && <span className="tag">Index Play</span>}
      </div>

      <div className="modal-body verdict-body">
        <dl className="compare">
          <div className="compare-row" data-tone="bad">
            <dt>You played</dt>
            <dd>{ACTION_LABELS[playerAction]}</dd>
          </div>
          <div className="compare-row" data-tone="good">
            <dt>Correct play</dt>
            <dd>
              {isDeviation && deviationThreshold != null && (
                <span className="tag">
                  {deviationUsesRunningCount
                    ? `RC ${deviationDirection === 'gte' ? '0+' : '0−'}`
                    : `TC ${deviationThreshold >= 0 ? '+' : ''}${deviationThreshold}`}
                </span>
              )}
              {ACTION_LABELS[correctAction]}
            </dd>
          </div>
        </dl>
        <p className="explanation">{explanation}</p>
      </div>

      <div className="verdict-actions">
        {blockMode && onForceCorrect ? (
          <>
            <button type="button" data-primary className="btn-cta" onClick={onForceCorrect}>Try Again</button>
            {onPlayAnyways && <button type="button" className="btn btn-quiet" onClick={onPlayAnyways}>Play Anyways</button>}
          </>
        ) : (
          <button type="button" data-primary className="btn-cta" onClick={onClose}>Got It</button>
        )}
      </div>
    </Modal>
  );
}
