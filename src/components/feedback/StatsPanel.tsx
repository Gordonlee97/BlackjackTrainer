import { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { useStatsStore } from '../../store/statsStore';
import { useAnimatedNumber } from '../../hooks/useAnimatedNumber';

export default function StatsPanel() {
  const { handsPlayed, correctDecisions, totalDecisions, accuracy, currentStreak, bestStreak } = useStatsStore();

  const animatedHands = useAnimatedNumber(handsPlayed);
  const animatedAccuracy = useAnimatedNumber(accuracy, 400);
  const animatedStreak = useAnimatedNumber(currentStreak);
  const animatedBest = useAnimatedNumber(bestStreak);

  const [milestoneHit, setMilestoneHit] = useState(false);
  const prevStreakRef = useRef(currentStreak);

  useEffect(() => {
    const milestones = [5, 10, 25, 50];
    const prev = prevStreakRef.current;
    prevStreakRef.current = currentStreak;

    if (currentStreak > prev && milestones.includes(currentStreak)) {
      const start = setTimeout(() => setMilestoneHit(true), 0);
      const end = setTimeout(() => setMilestoneHit(false), 1000);
      return () => { clearTimeout(start); clearTimeout(end); };
    }
  }, [currentStreak]);

  const accuracyTone = totalDecisions > 0 && accuracy >= 90 ? 'good' : totalDecisions > 5 && accuracy < 70 ? 'bad' : undefined;

  return (
    <dl className="stats">
      <Stat label="Hands" value={handsPlayed > 0 ? animatedHands : '—'} />
      <Stat
        label="Accuracy"
        value={totalDecisions > 0 ? `${animatedAccuracy.toFixed(1)}%` : '—'}
        tone={accuracyTone}
        title={totalDecisions > 0 ? `${correctDecisions} of ${totalDecisions} decisions correct` : undefined}
      />
      <Stat
        label="Streak"
        tone={currentStreak >= 5 ? 'good' : undefined}
        value={
          <motion.span className="inline-block" animate={milestoneHit ? { scale: [1, 1.35, 1] } : {}} transition={{ duration: 0.6, ease: 'easeOut' }}>
            {currentStreak > 0 ? animatedStreak : '—'}
          </motion.span>
        }
      />
      <Stat label="Best" value={bestStreak > 0 ? animatedBest : '—'} />
    </dl>
  );
}

function Stat({ label, value, tone, title }: {
  label: string;
  value: React.ReactNode;
  tone?: 'good' | 'bad';
  title?: string;
}) {
  return (
    <div className="stat" title={title}>
      <dt>{label}</dt>
      <dd data-tone={tone}>{value}</dd>
    </div>
  );
}
