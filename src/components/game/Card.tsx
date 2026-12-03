import { motion } from 'framer-motion';
import type { Card as CardType } from '../../engine/types';
import { CardBack, CardFront } from './CardFace';

interface CardProps {
  card: CardType;
  index?: number;
  delay?: number;
  smoothLayout?: boolean;
  settled?: boolean;
  /** Unique index across all cards on table, used for rotation variation */
  dealId?: number;
  /** Card is being swept off the table */
  sweeping?: boolean;
  /** Stagger delay for sweep animation */
  sweepDelay?: number;
}

// Cards fly in from, and sweep back toward, the shoe at the top right
const SHOE = { x: 350, y: -300, scale: 0.85 };

export default function Card({ card, index = 0, delay = 0, smoothLayout = false, settled = false, dealId = 0, sweeping = false, sweepDelay = 0 }: CardProps) {
  const sweepRotate = -5 + ((dealId % 7) - 3) * 3;

  return (
    <motion.div
      layout={smoothLayout}
      className="card-slot"
      style={{ marginLeft: index > 0 ? 'var(--card-overlap)' : '0', zIndex: index }}
      initial={{ ...SHOE, rotate: 18 + ((dealId % 5) - 2) * 2.5, opacity: 0.7 }}
      animate={sweeping ? { ...SHOE, rotate: sweepRotate, opacity: 0 } : { x: 0, y: 0, rotate: 0, scale: 1, opacity: 1 }}
      transition={sweeping ? {
        duration: 0.35,
        ease: [0.4, 0, 0.8, 0.2],
        delay: sweepDelay,
        opacity: { duration: 0.25, delay: sweepDelay + 0.08 },
      } : {
        type: 'spring',
        stiffness: 380,
        damping: 26,
        mass: 0.7,
        delay,
        layout: { type: 'spring', stiffness: 200, damping: 28 },
        opacity: { duration: 0.15, delay },
      }}
    >
      <div className={`card ${settled ? 'card-float' : ''}`} style={settled ? { animationDelay: `${index * 0.4}s` } : undefined}>
        <motion.div
          className="card-flipper"
          initial={false}
          animate={{ rotateY: card.faceUp ? 0 : 180 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        >
          {/* A face-down card keeps its face out of the page, so it can't be read early */}
          <div className="card-side">{card.faceUp && <CardFront rank={card.rank} suit={card.suit} />}</div>
          <div className="card-side card-side-back" aria-hidden={card.faceUp}><CardBack /></div>
        </motion.div>
      </div>
    </motion.div>
  );
}
