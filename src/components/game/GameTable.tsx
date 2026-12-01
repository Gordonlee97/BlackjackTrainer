import { useEffect, useCallback, useState, useRef } from 'react';
import { useAnimatedNumber } from '../../hooks/useAnimatedNumber';
import { motion, AnimatePresence } from 'framer-motion';
import { useGameStore } from '../../store/gameStore';
import { useCountStore } from '../../store/countStore';
import { useDealerPlay } from '../../hooks/useDealerPlay';
import { useNaturalReveal } from '../../hooks/useNaturalReveal';
import { computeTrueCount } from '../../engine/counting';
import { useSettingsStore } from '../../store/settingsStore';
import { useStatsStore } from '../../store/statsStore';
import type { StrategyAdvice } from '../../strategy/advisor';
import { getCorrectAction } from '../../strategy/advisor';
import { buildStrategy } from '../../strategy/charts';
import { decisionKey } from '../../strategy/decisionKey';
import type { FinalAction, FullStrategy } from '../../strategy/types';
import type { GamePhase, HandState } from '../../engine/types';
import { playWin, playBlackjack, playLose, playPush, playCardSlide, playButtonPress, playNextHand, playLockIn, playSweep, playDealButton, setMasterVolume } from '../../engine/sounds';
import DealerHand from './DealerHand';
import PlayerHand from './PlayerHand';
import ActionButtons from './ActionButtons';
import BetControls from './BetControls';
import StatsPanel from '../feedback/StatsPanel';
import StrategyModal from '../feedback/StrategyModal';
import StrategyChartModal from '../feedback/StrategyChartModal';
import { BetSpreadFeedback } from '../feedback/BetSpreadFeedback';
import { evaluateBet } from '../../strategy/betSpread';
import SettingsModal from './SettingsModal';
import RunningCount from './RunningCount';
import RebuyModal from './RebuyModal';

interface GameTableProps {
  onBackToMenu: () => void;
}

const SPLIT_DEAL_INTERVAL = 600;
const SWEEP_DURATION = 600;

function isAwaitingSplitCard(hand: HandState): boolean {
  return hand.isSplit && hand.cards.length === 1;
}

function summarizePayoff(hands: HandState[]): 'win' | 'blackjack' | 'lose' | 'push' {
  const results = hands.map(h => h.result);
  if (results.includes('blackjack')) return 'blackjack';
  if (results.includes('win')) return 'win';
  if (results.includes('lose')) return 'lose';
  return 'push';
}

function pickResultSound(hands: HandState[]) {
  const results = hands.map(h => h.result);
  if (results.includes('blackjack')) return playBlackjack;
  if (results.includes('win')  && !results.includes('lose')) return playWin;
  if (results.includes('lose') && !results.includes('win'))  return playLose;
  return playPush;
}

// Store actions are stable references, so they can be looked up outside React.
const ACTION_EXECUTORS: Record<FinalAction, () => void> = {
  HIT:       () => useGameStore.getState().hit(),
  STAND:     () => useGameStore.getState().stand(),
  DOUBLE:    () => useGameStore.getState().double(),
  SPLIT:     () => useGameStore.getState().split(),
  SURRENDER: () => useGameStore.getState().surrender(),
};

const controlVariants = {
  enter: { opacity: 0, y: 16, scale: 0.95 },
  show:  { opacity: 1, y: 0,  scale: 1,   transition: { type: 'spring' as const, damping: 22, stiffness: 260 } },
  exit:  { opacity: 0, y: -12, scale: 0.95, transition: { duration: 0.15 } },
};

export default function GameTable({ onBackToMenu }: GameTableProps) {
  const game = useGameStore();
  const { rules } = useSettingsStore();
  const recordDecision = useStatsStore(s => s.recordDecision);
  const recordHandPlayed = useStatsStore(s => s.recordHandPlayed);
  const strategyRef = useRef<FullStrategy | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [chartOpen, setChartOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [rebuyOpen, setRebuyOpen] = useState(false);
  const [settleBounce, setSettleBounce] = useState(false);
  const [correctFlash, setCorrectFlash] = useState(false);
  const [modalData, setModalData] = useState<{
    playerAction: FinalAction;
    advice: StrategyAdvice;
  } | null>(null);
  const [pendingAction, setPendingAction] = useState<(() => void) | null>(null);
  const [pendingWrongAction, setPendingWrongAction] = useState<(() => void) | null>(null);

  const runningCount = useCountStore(s => s.runningCount);

  const currentTrueCount = rules.useDeviations && rules.showCount !== 'off'
    ? computeTrueCount(runningCount, game.shoeSize, game.shoeSize - game.shoe.length)
    : null;

  const recordedDecisionRef = useRef<string | null>(null);
  const [actionResetKey, setActionResetKey] = useState(0);
  const animatedBalance = useAnimatedNumber(game.balance);

  // Juice states
  const [lockedIn, setLockedIn] = useState(false);
  const [dealerSuspense, setDealerSuspense] = useState(false);
  const [sweepingCards, setSweepingCards] = useState(false);
  const resultPayoff = game.phase === 'complete' ? summarizePayoff(game.playerHands) : null;
  // The vignette's CSS animation ends at opacity 0, so it can stay mounted until the next hand.
  const goldVignette = resultPayoff === 'blackjack';

  // Sync volume setting
  useEffect(() => { setMasterVolume(rules.soundVolume / 100); }, [rules.soundVolume]);

  useEffect(() => { strategyRef.current = buildStrategy(rules); }, [rules]);
  useEffect(() => { game.initGame(rules); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Sync settings changes to gameStore so deal() uses latest practiceMode, etc.
  useEffect(() => { useGameStore.setState({ rules }); }, [rules]);

  // Animated split — split() leaves 1-card hands; deal their second cards one at a time.
  // Actions stay disabled while any split hand is still waiting for its card.
  const splitDealPending = game.playerHands.some(isAwaitingSplitCard);
  const splitHandCount = game.playerHands.length;
  useEffect(() => {
    if (game.phase !== 'player_turn') return;
    const pendingIndices = useGameStore.getState().playerHands
      .map((h, i) => (isAwaitingSplitCard(h) ? i : -1))
      .filter(i => i !== -1);

    // Fire-and-forget: cancelling mid-sequence would strand a 1-card hand.
    pendingIndices.forEach((handIndex, i) => {
      setTimeout(() => {
        useGameStore.getState().dealToSplitHand(handIndex);
        playCardSlide();
      }, (i + 1) * SPLIT_DEAL_INTERVAL);
    });
  }, [splitHandCount, game.phase]);

  useDealerPlay(game.phase, setDealerSuspense);

  // Stats + sound on complete
  useEffect(() => {
    if (game.phase === 'complete') {
      recordHandPlayed();
      const t = setTimeout(() => pickResultSound(game.playerHands)(), 100);
      return () => clearTimeout(t);
    }
  }, [game.phase]); // eslint-disable-line react-hooks/exhaustive-deps

  // Deal sound — card slide per card (4 cards, 150ms stagger matching card animation)
  useEffect(() => {
    if (game.phase === 'dealing') {
      const timers = [0, 150, 300, 450].map((d) =>
        setTimeout(() => playCardSlide(), d)
      );
      return () => timers.forEach(clearTimeout);
    }
  }, [game.phase]);

  // Phase-driven visual state is adjusted during render when the phase changes
  // (React's "adjusting state when a prop changes" pattern) rather than in an
  // effect, which would render once with stale values first.
  const [prevPhase, setPrevPhase] = useState<GamePhase | null>(null); // null: treat mount as a change
  if (prevPhase !== game.phase) {
    setPrevPhase(game.phase);
    if (game.phase === 'player_turn') setSettleBounce(true); // cards settle as the turn begins
    if (game.phase === 'dealer_turn') setLockedIn(true);     // player's cards lock in
    if (game.phase === 'betting') { setLockedIn(false); setDealerSuspense(false); }
  }

  // Auto-prompt rebuy when the player reaches the betting phase broke
  const brokeAtBetting = game.phase === 'betting' && game.balance < 5;
  const [prevBrokeAtBetting, setPrevBrokeAtBetting] = useState(false);
  if (prevBrokeAtBetting !== brokeAtBetting) {
    setPrevBrokeAtBetting(brokeAtBetting);
    if (brokeAtBetting) setRebuyOpen(true);
  }

  // Settle bounce ends after 300ms; a new player turn also resets decision tracking
  useEffect(() => {
    if (game.phase === 'player_turn') {
      recordedDecisionRef.current = null;
      const timer = setTimeout(() => setSettleBounce(false), 300);
      return () => clearTimeout(timer);
    }
  }, [game.phase]);

  // Lock-in sound
  useEffect(() => {
    if (game.phase === 'dealer_turn') playLockIn();
  }, [game.phase]);

  useNaturalReveal(game.phase, game.pendingNatural);

  // Reads live store state (not this render's snapshot) so keyboard shortcuts, which
  // can fire between renders, always grade against the current hand and true count.
  const checkStrategy = useCallback((): StrategyAdvice | null => {
    const s = useGameStore.getState();
    const hand = s.getActiveHand();
    const upcard = s.getDealerUpcard();
    if (!hand || !upcard || !strategyRef.current) return null;

    let tc: number | null = null;
    let rc: number | undefined;
    if (rules.useDeviations && rules.showCount !== 'off') {
      rc = useCountStore.getState().runningCount;
      tc = computeTrueCount(rc, s.shoeSize, s.shoeSize - s.shoe.length);
    }

    return getCorrectAction(hand.cards, upcard, rules, s.canDouble(), s.canSplit(), s.canSurrender(), strategyRef.current, tc, rc);
  }, [rules]);

  const handlePlayerAction = useCallback((action: FinalAction) => {
    const s = useGameStore.getState();
    const execute = ACTION_EXECUTORS[action];
    const advice = checkStrategy();
    if (!advice) { execute(); return; }

    const isCorrect = advice.correctAction === action;
    // Only record stats once per decision point — skip duplicate wrong attempts via "Try Again"
    const key = decisionKey(s.playerHands, s.activeHandIndex);
    const alreadyRecorded = recordedDecisionRef.current === key;
    if (!alreadyRecorded) {
      recordDecision(isCorrect);
      if (!isCorrect) recordedDecisionRef.current = key;
    }

    if (isCorrect) {
      setCorrectFlash(true);
      setTimeout(() => setCorrectFlash(false), 400);
      playButtonPress();
      if (action === 'HIT' || action === 'DOUBLE') setTimeout(() => playCardSlide(), 50);
      execute();
    } else {
      setModalData({ playerAction: action, advice });
      if (rules.wrongMoveAction === 'block') {
        // Block mode: show modal, save wrong action for "Play Anyways" option.
        // User can try again or choose to play their original move.
        setPendingWrongAction(() => execute);
      } else {
        // Feedback mode: show modal, execute correct action on dismiss.
        setPendingAction(() => ACTION_EXECUTORS[advice.correctAction]);
      }
      setModalOpen(true);
    }
  }, [checkStrategy, rules.wrongMoveAction, recordDecision]);

  const handleDeal = useCallback(() => {
    const s = useGameStore.getState();
    if (s.phase !== 'betting' || s.currentBet <= 0 || s.currentBet > s.balance) return;
    playDealButton();
    s.deal();
  }, []);

  // The sweep finishes on a timer; cancel it if the table closes mid-sweep (e.g. back to menu)
  const sweepTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (sweepTimerRef.current) clearTimeout(sweepTimerRef.current);
  }, []);

  const handleNextHand = useCallback(() => {
    if (sweepingCards) return; // ignore repeats during the sweep
    playSweep();
    setSweepingCards(true);
    sweepTimerRef.current = setTimeout(() => {
      sweepTimerRef.current = null;
      useGameStore.getState().newHand();
      setSweepingCards(false);
      playNextHand();
    }, SWEEP_DURATION);
  }, [sweepingCards]);

  // Keyboard shortcuts
  const anyModalOpen = modalOpen || chartOpen || settingsOpen || rebuyOpen;
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || anyModalOpen) return;
      const s = useGameStore.getState();

      // Space deals and starts the next hand. preventDefault stops it from also
      // clicking whichever button (e.g. a chip) still has focus.
      if (e.key === ' ') {
        if (s.phase === 'betting') { e.preventDefault(); handleDeal(); }
        else if (s.phase === 'complete') { e.preventDefault(); handleNextHand(); }
        return;
      }

      if (s.phase !== 'player_turn' || s.playerHands.some(isAwaitingSplitCard)) return;
      switch (e.key.toLowerCase()) {
        case 'h': if (s.canHit())       handlePlayerAction('HIT');       break;
        case 's': handlePlayerAction('STAND'); break;
        case 'd': if (s.canDouble())    handlePlayerAction('DOUBLE');    break;
        case 'p': if (s.canSplit())     handlePlayerAction('SPLIT');     break;
        case 'r': if (s.canSurrender()) handlePlayerAction('SURRENDER'); break;
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [anyModalOpen, handlePlayerAction, handleDeal, handleNextHand]);

  const handleModalClose = () => {
    if (pendingAction) pendingAction();
    else setActionResetKey(k => k + 1); // Block mode: reset button hover states
    setModalOpen(false); setModalData(null); setPendingAction(null); setPendingWrongAction(null);
  };
  const handleForceCorrect = () => { handleModalClose(); };
  const handlePlayAnyways = () => {
    if (pendingWrongAction) pendingWrongAction();
    setActionResetKey(k => k + 1);
    setModalOpen(false); setModalData(null); setPendingAction(null); setPendingWrongAction(null);
  };

  const shoePercent = game.shoeSize > 0 ? (game.shoe.length / game.shoeSize) * 100 : 0;

  return (
    <div
      className="h-screen flex flex-col overflow-hidden select-none"
      style={{
        background: 'radial-gradient(ellipse 140% 120% at 50% 30%, #1d7a40 0%, #125929 45%, #071a0e 100%)',
      }}
    >
      {/* ══ TOP BAR ══ */}
      <div
        className="shrink-0 flex items-center justify-between relative overflow-hidden"
        style={{ background: 'var(--surface-dark)', borderBottom: '1px solid var(--border-subtle)', padding: '0 var(--space-lg)', height: 'var(--topbar-h)' }}
      >
        {/* Left: Settings + Charts */}
        <div className="flex items-center gap-3 shrink-0">
          <motion.button
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.96 }}
            onClick={() => setSettingsOpen(true)}
            aria-label="Settings"
            className="topbar-btn flex items-center gap-3 text-white/60 hover:text-white/90 transition-colors text-base font-semibold tracking-wide rounded-full"
            style={{
              padding: 'var(--space-sm) var(--space-lg)',
              background: 'var(--surface-glass)',
              border: '1px solid var(--border-light)',
            }}
          >
            <span className="leading-none" style={{ fontSize: 'var(--text-lg)' }}>⚙</span>
            <span className="topbar-btn-label">Settings</span>
          </motion.button>

          <motion.button
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.96 }}
            onClick={() => setChartOpen(true)}
            aria-label="Strategy charts"
            className="topbar-btn flex items-center gap-3 text-white/60 hover:text-white/90 transition-colors text-base font-semibold tracking-wide rounded-full"
            style={{
              padding: 'var(--space-sm) var(--space-lg)',
              background: 'var(--surface-glass)',
              border: '1px solid var(--border-light)',
            }}
          >
            <span className="leading-none" style={{ fontSize: 'var(--text-lg)' }}>♠</span>
            <span className="topbar-btn-label">Charts</span>
          </motion.button>

        </div>

        <div className="topbar-stats absolute left-1/2 top-1/2" style={{ transform: 'translate(-50%, -50%)' }}>
          <StatsPanel />
        </div>

        {/* Phone only (see index.css): the count moves here so it doesn't cover the dealer's hand */}
        {rules.showCount !== 'off' && (
          <div className="topbar-count absolute left-1/2 top-1/2" style={{ transform: 'translate(-50%, -50%)' }}>
            <RunningCount compact mode={rules.showCount as 'always' | 'hover'} trueCount={currentTrueCount} />
          </div>
        )}

        {/* Right: Balance */}
        <div className="flex items-center shrink-0">
          <div className="text-right">
            <span className="text-xs text-white/35 tracking-widest uppercase block leading-none mb-2">Balance</span>
            <span className="font-black text-yellow-400 leading-none whitespace-nowrap" style={{ fontSize: 'var(--text-3xl)' }}>${animatedBalance.toLocaleString()}</span>
          </div>
        </div>
      </div>

      {/* ══ DEALER ZONE ══ */}
      <div className="dealer-zone flex-[3.75] flex flex-col items-center justify-center min-h-0 relative">
        {rules.showCount !== 'off' && (
          <div className="table-count absolute top-4 left-6 z-10">
            <RunningCount mode={rules.showCount as 'always' | 'hover'} trueCount={currentTrueCount} />
          </div>
        )}
        {/* Shoe bar — top right of game area */}
        <div className="absolute top-4 right-6 z-10 flex items-center gap-3" title="Cards left in the shoe">
          <span className="text-white/35 uppercase tracking-widest leading-none" style={{ fontSize: 'var(--text-xs)', fontWeight: 700 }}>Shoe</span>
          <div
            className="relative bg-black/30 rounded-full overflow-hidden"
            role="progressbar"
            aria-label="Cards left in the shoe"
            aria-valuenow={Math.round(shoePercent)}
            aria-valuemin={0}
            aria-valuemax={100} style={{ width: `clamp(${100 + rules.numDecks * 8}px, ${12 + rules.numDecks}vw, ${200 + rules.numDecks * 12}px)`, height: '18px' }}>
            <motion.div
              className="h-full rounded-full"
              animate={{ width: `${shoePercent}%` }}
              transition={{ duration: 0.7, ease: 'easeOut' }}
              style={{
                background: shoePercent > 25 ? 'rgba(250,204,21,0.65)' : 'rgba(239,68,68,0.75)',
              }}
            />
            {Array.from({ length: rules.numDecks - 1 }).map((_, i) => (
              <div
                key={i}
                className="absolute top-0 h-full"
                style={{
                  left: `${((i + 1) / rules.numDecks) * 100}%`,
                  width: '1px',
                  background: 'rgba(0,0,0,0.5)',
                }}
              />
            ))}
          </div>
          <span style={{ fontSize: 'var(--text-sm)', fontWeight: 700, color: shoePercent > 25 ? 'rgba(255,255,255,0.30)' : 'rgba(239,68,68,0.7)' }}>{Math.round(shoePercent)}%</span>
        </div>
        <div className="flex flex-col items-center justify-center">
          <DealerHand
            hand={game.dealerHand}
            holeCardRevealed={game.dealerHoleCardRevealed}
            showHandTotals={rules.showHandTotals}
            settleBounce={settleBounce}
            suspense={dealerSuspense}
            sweeping={sweepingCards}
          />
        </div>
      </div>

      {/* ══ DIVIDER — fixed height so message pill appearing/disappearing never shifts cards ══ */}
      <div className="shrink-0 flex items-center gap-6 px-12" style={{ height: 'var(--divider-h)' }}>
        <div className="flex-1 h-px" style={{ background: 'rgba(255,255,255,0.09)' }} />
        <AnimatePresence mode="wait">
          {game.message && (
            <motion.div
              key={game.message}
              className="shrink-0 text-base font-semibold text-white/85 whitespace-nowrap rounded-full"
              style={{ padding: 'var(--space-sm) var(--modal-padding-x)', background: 'var(--surface-dark)', border: '1px solid var(--border-light)' }}
              initial={{ opacity: 0, scale: 0.88 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.92 }}
              transition={{ type: 'spring', damping: 22, stiffness: 300 }}
            >
              {game.message}
            </motion.div>
          )}
          {correctFlash && !game.message && (
            <motion.div
              key="correct-flash"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={{ duration: 0.15 }}
              style={{
                padding: 'var(--space-sm) var(--space-lg)',
                borderRadius: 'var(--radius-full)',
                background: 'rgba(16,185,129,0.15)',
                border: '1px solid rgba(16,185,129,0.3)',
                color: '#10b981',
                fontSize: 'var(--text-sm)',
                fontWeight: 700,
              }}
            >
              ✓ Correct
            </motion.div>
          )}
        </AnimatePresence>
        <div className="flex-1 h-px" style={{ background: 'rgba(255,255,255,0.09)' }} />
      </div>

      {/* ══ PLAYER ZONE ══ */}
      <div className="flex-[6.25] flex flex-col min-h-0">
        {/* Cards — fills available space, anchored to bottom so height changes grow upward */}
        <div
          className="flex-1 flex items-end justify-center min-h-0"
          style={{ paddingBottom: 'calc(var(--badge-slot-h) + var(--badge-offset-top) + var(--space-sm))' }}
        >
          <div className="flex items-start justify-center" style={{ gap: 'var(--gap-cards)' }}>
            {game.playerHands.map((hand, i) => (
              <PlayerHand
                key={i}
                hand={hand}
                isActive={i === game.activeHandIndex && game.phase === 'player_turn'}
                handIndex={i}
                totalHands={game.playerHands.length}
                showHandTotals={rules.showHandTotals}
                settleBounce={settleBounce}
                lockedIn={lockedIn}
                resultPayoff={resultPayoff}
                hideOverlays={sweepingCards}
              />
            ))}
          </div>
        </div>

        {/* Controls — fixed height, content absolutely positioned so cards never shift */}
        <div className="shrink-0 relative" style={{ height: 'var(--controls-h)' }}>
          <AnimatePresence mode="wait">
            {game.phase === 'betting' && (
              <motion.div
                key="betting"
                className="absolute inset-x-0 top-0 bottom-0 flex flex-col items-center justify-end"
                style={{ paddingBottom: 'var(--space-lg)' }}
                variants={controlVariants}
                initial="enter"
                animate="show"
                exit="exit"
              >
                <BetControls
                  currentBet={game.currentBet}
                  balance={game.balance}
                  onBetChange={game.placeBet}
                  onDeal={handleDeal}
                  onAddFunds={() => setRebuyOpen(true)}
                />
              </motion.div>
            )}

            {game.phase === 'player_turn' && (
              <motion.div
                key="player"
                className="absolute inset-x-0 top-0 bottom-0 flex flex-col items-center justify-end"
                style={{ paddingBottom: 'var(--space-lg)' }}
                variants={controlVariants}
                initial="enter"
                animate="show"
                exit="exit"
              >
                <ActionButtons
                  key={actionResetKey}
                  onHit={() => handlePlayerAction('HIT')}
                  onStand={() => handlePlayerAction('STAND')}
                  onDouble={() => handlePlayerAction('DOUBLE')}
                  onSplit={() => handlePlayerAction('SPLIT')}
                  onSurrender={() => handlePlayerAction('SURRENDER')}
                  canHit={game.canHit()}
                  canDouble={game.canDouble()}
                  canSplit={game.canSplit()}
                  canSurrender={game.canSurrender()}
                  disabled={modalOpen || splitDealPending}
                />
              </motion.div>
            )}

            {game.phase === 'dealer_turn' && (
              <motion.div
                key="dealer"
                className="absolute inset-x-0 top-0 bottom-0 flex flex-col items-center justify-end gap-3"
                style={{ paddingBottom: 'var(--space-lg)' }}
                variants={controlVariants}
                initial="enter"
                animate="show"
                exit="exit"
              >
                <motion.span
                  className="text-white/50 text-base font-semibold tracking-widest uppercase"
                  animate={{ opacity: [0.35, 0.8, 0.35] }}
                  transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
                >
                  Dealer playing…
                </motion.span>
                <div className="flex gap-1.5">
                  {[0, 1, 2].map((i) => (
                    <motion.div
                      key={i}
                      className="w-1.5 h-1.5 bg-white/30 rounded-full"
                      animate={{ opacity: [0.3, 1, 0.3] }}
                      transition={{ duration: 1.2, repeat: Infinity, delay: i * 0.2, ease: 'easeInOut' }}
                    />
                  ))}
                </div>
              </motion.div>
            )}

            {game.phase === 'complete' && (
              <motion.div
                key="complete"
                className="absolute inset-x-0 top-0 bottom-0 flex flex-col items-center justify-end"
                style={{ paddingBottom: 'var(--space-lg)' }}
                variants={controlVariants}
                initial="enter"
                animate="show"
                exit="exit"
              >
                {rules?.deviationsPracticeMode && game.betSnapshotTC !== null && (() => {
                  const cardsDealt = game.shoeSize - game.shoe.length;
                  const decisionTC = computeTrueCount(runningCount, game.shoeSize, cardsDealt);
                  const betAmount = game.playerHands[0]?.bet ?? 0;
                  const evaluation = evaluateBet(betAmount, rules.betUnit, game.betSnapshotTC);
                  return (
                    <div style={{ marginBottom: 'var(--space-md)' }}>
                      <BetSpreadFeedback
                        betTimeTC={game.betSnapshotTC}
                        decisionTC={decisionTC !== game.betSnapshotTC ? decisionTC : null}
                        evaluation={evaluation}
                      />
                    </div>
                  );
                })()}
                <motion.button
                  whileHover={{ scale: 1.04, y: -3 }}
                  whileTap={{ scale: 0.96 }}
                  onClick={handleNextHand}
                  className="btn-cta font-black uppercase tracking-widest cta-pulse"
                  style={{
                    padding: 'var(--cta-padding-y) var(--cta-padding-x)',
                    fontSize: 'var(--text-xl)',
                    borderRadius: 'var(--cta-radius)',
                  }}
                >
                  Next Hand
                </motion.button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* ══ STRATEGY MODAL ══ */}
      {modalData && (
        <StrategyModal
          isOpen={modalOpen}
          playerAction={modalData.playerAction}
          correctAction={modalData.advice.correctAction}
          handType={modalData.advice.handType}
          playerTotal={modalData.advice.playerTotal}
          dealerUpcard={modalData.advice.dealerUpcard}
          isDeviation={modalData.advice.isDeviation}
          deviationThreshold={modalData.advice.deviationThreshold}
          deviationDirection={modalData.advice.deviationDirection}
          deviationUsesRunningCount={modalData.advice.deviationUsesRunningCount}
          onClose={handleModalClose}
          onForceCorrect={rules.wrongMoveAction === 'block' ? handleForceCorrect : undefined}
          onPlayAnyways={rules.wrongMoveAction === 'block' ? handlePlayAnyways : undefined}
          blockMode={rules.wrongMoveAction === 'block'}
        />
      )}

      {/* ══ CHART MODAL ══ */}
      <StrategyChartModal
        isOpen={chartOpen}
        onClose={() => setChartOpen(false)}
        rules={rules}
      />

      {/* ══ SETTINGS MODAL ══ */}
      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onBackToMenu={onBackToMenu}
      />

      {/* ══ REBUY MODAL ══ */}
      <RebuyModal
        isOpen={rebuyOpen}
        onRebuy={(amount) => { game.rebuy(amount); setRebuyOpen(false); }}
        onClose={() => setRebuyOpen(false)}
        onBackToMenu={onBackToMenu}
      />

      {/* ══ GOLD VIGNETTE — blackjack celebration flash ══ */}
      {goldVignette && (
        <div
          className="fixed inset-0 pointer-events-none gold-vignette"
          style={{
            background: 'radial-gradient(ellipse at center, transparent 50%, rgba(250,204,21,0.15) 100%)',
            zIndex: 100,
          }}
        />
      )}
    </div>
  );
}
