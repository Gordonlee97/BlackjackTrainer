import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useCountStore } from '../../store/countStore';

interface RunningCountProps {
  mode: 'always' | 'hover';
  trueCount?: number | null;
  /** One-line pill for the phone top bar; tap toggles the hidden count. */
  compact?: boolean;
}

function formatCount(value: number): string {
  const sign = value > 0 ? '+' : value < 0 ? '−' : '';
  return `${sign}${Math.abs(value)}`;
}

function countColor(value: number): string {
  if (value > 0) return 'count-up';
  if (value < 0) return 'count-down';
  return 'count-even';
}

export default function RunningCount({ mode, trueCount, compact }: RunningCountProps) {
  const count = useCountStore((s) => s.runningCount);
  const [hovered, setHovered] = useState(false);

  const revealed = mode === 'always' || hovered;
  const toggle = () => { if (mode === 'hover') setHovered(h => !h); };

  if (compact) {
    return (
      <button type="button" className="count-pill" onClick={toggle} aria-label={revealed ? 'Hide running count' : 'Show running count'}>
        <span className="count-key">RC</span>
        <span className={`count-pill-value ${revealed ? countColor(count) : 'count-hidden'}`}>{revealed ? formatCount(count) : '?'}</span>
        {trueCount != null && (
          <>
            <span className="count-key">TC</span>
            <span className={`count-pill-value ${revealed ? countColor(trueCount) : 'count-hidden'}`}>{revealed ? formatCount(trueCount) : '?'}</span>
          </>
        )}
      </button>
    );
  }

  return (
    <div
      className={`count-panel ${mode === 'hover' ? 'count-panel-hover' : ''}`}
      tabIndex={mode === 'hover' ? 0 : undefined}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setHovered(true)}
      onBlur={() => setHovered(false)}
    >
      <span className="count-title">Running Count</span>

      <div className={`count-body ${trueCount != null ? 'count-body-tc' : ''}`}>
        <div className={`count-layer ${revealed ? 'faded' : ''}`}>
          <span className="count-number count-hidden">?</span>
          {mode === 'hover' && (
            <span className="count-hint">
              <span className="hint-hover">Hover to reveal</span>
              <span className="hint-tap">Tap to reveal</span>
            </span>
          )}
        </div>

        <div className={`count-layer ${revealed ? '' : 'faded'}`} aria-hidden={!revealed}>
          <div className="count-number">
            <AnimatePresence mode="popLayout">
              <motion.span key={count} className={countColor(count)} initial={{ y: -8, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 8, opacity: 0 }} transition={{ duration: 0.15 }}>
                {formatCount(count)}
              </motion.span>
            </AnimatePresence>
          </div>
          {trueCount != null && (
            <div className="count-true">
              <span className="count-key">TC</span>
              <AnimatePresence mode="popLayout">
                <motion.span key={trueCount} className={`count-true-value ${countColor(trueCount)}`} initial={{ y: -6, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 6, opacity: 0 }} transition={{ duration: 0.15 }}>
                  {formatCount(trueCount)}
                </motion.span>
              </AnimatePresence>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
