import { useEffect, useCallback, useState, useRef } from 'react';
import type { CSSProperties } from 'react';
import { useAnimatedNumber } from '../../hooks/useAnimatedNumber';
import { motion, AnimatePresence } from 'framer-motion';
import { Meter, MeterIndicator, MeterTrack } from '@ui-sdk/react/meter';
import { Check, Settings, Table2 } from 'lucide-react';
import { useGameStore } from '../../store/gameStore';
import { useCountStore } from '../../store/countStore';
import { useDealerPlay } from '../../hooks/useDealerPlay';
import { useNaturalReveal } from '../../hooks/useNaturalReveal';
import { computeTrueCount } from '../../engine/counting';
import { useSettingsStore } from '../../store/settingsStore';
import { useStatsStore } from '../../store/statsStore';
import { gradesWithCount } from '../../store/ruleChanges';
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
import BetControls, { BetSpot } from './BetControls';
import TablePrint from './TablePrint';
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
    if (gradesWithCount(rules, s.weakDeal)) {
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
      const hand = s.playerHands[s.activeHandIndex];
      recordDecision(isCorrect, advice, hand.cards.length !== 2 || hand.isSplit || !s.canDouble());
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
    setModalOpen(false); setPendingAction(null); setPendingWrongAction(null);
  };
  const handleForceCorrect = () => { handleModalClose(); };
  const handlePlayAnyways = () => {
    if (pendingWrongAction) pendingWrongAction();
    setActionResetKey(k => k + 1);
    setModalOpen(false); setPendingAction(null); setPendingWrongAction(null);
  };

  const shoePercent = game.shoeSize > 0 ? (game.shoe.length / game.shoeSize) * 100 : 0;
  const countMode = rules.showCount === 'off' ? null : rules.showCount;
  const showBetSpot = game.phase === 'betting' && game.playerHands.every(h => h.cards.length === 0);

  return (
    <div className="screen felt table-screen">
      <header className="topbar">
        <div className="topbar-actions">
          <button type="button" className="btn topbar-btn" onClick={() => setSettingsOpen(true)} aria-label="Settings">
            <Settings aria-hidden="true" />
            <span className="topbar-btn-label">Settings</span>
          </button>
          <button type="button" className="btn topbar-btn" onClick={() => setChartOpen(true)} aria-label="Strategy charts">
            <Table2 aria-hidden="true" />
            <span className="topbar-btn-label">Charts</span>
          </button>
        </div>

        <div className="topbar-center topbar-stats">
          <StatsPanel />
        </div>

        {/* Phone only (see index.css): the count moves here so it doesn't cover the dealer's hand */}
        {countMode && (
          <div className="topbar-center topbar-count">
            <RunningCount compact mode={countMode} trueCount={currentTrueCount} />
          </div>
        )}

        <div className="balance">
          <span className="balance-label">Balance</span>
          <span className="balance-value">${animatedBalance.toLocaleString()}</span>
        </div>
      </header>

      <div className="dealer-zone">
        {countMode && (
          <div className="table-count">
            <RunningCount mode={countMode} trueCount={currentTrueCount} />
          </div>
        )}
        <div className="shoe" title="Cards left in the shoe">
          <span className="shoe-label">Shoe</span>
          <Meter className="shoe-meter" value={Math.round(shoePercent)} aria-label="Cards left in the shoe" data-low={shoePercent <= 25 || undefined}>
            <MeterTrack className="shoe-track" style={{ '--decks': rules.numDecks } as CSSProperties}>
              <MeterIndicator className="shoe-fill" />
            </MeterTrack>
          </Meter>
          <span className="shoe-value" data-low={shoePercent <= 25 || undefined}>{Math.round(shoePercent)}%</span>
        </div>
        <DealerHand
          hand={game.dealerHand}
          holeCardRevealed={game.dealerHoleCardRevealed}
          showHandTotals={rules.showHandTotals}
          settleBounce={settleBounce}
          suspense={dealerSuspense}
          sweeping={sweepingCards}
        />
      </div>

      {/* Fixed height so the message pill appearing and disappearing never shifts cards */}
      <div className="divider">
        <AnimatePresence mode="wait">
          {game.message && (
            <motion.div
              key={game.message}
              className="message"
              role="status"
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
              className="message message-good"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={{ duration: 0.15 }}
            >
              <Check aria-hidden="true" />
              Correct
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="player-zone">
        <TablePrint hitsSoft17={rules.dealerHitsSoft17} covered={!showBetSpot} />

        {/* Cards fill the available space, anchored to the bottom so height changes grow upward */}
        <div className="player-area">
          {showBetSpot ? (
            <BetSpot amount={game.currentBet} />
          ) : (
            <div className="player-hands">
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
          )}
        </div>

        {/* Fixed height; phase content is absolute so cards never shift */}
        <div className="controls">
          <AnimatePresence mode="wait">
            {game.phase === 'betting' && (
              <motion.div key="betting" className="phase" variants={controlVariants} initial="enter" animate="show" exit="exit">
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
              <motion.div key="player" className="phase" variants={controlVariants} initial="enter" animate="show" exit="exit">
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
              <motion.div key="dealer" className="phase" variants={controlVariants} initial="enter" animate="show" exit="exit">
                <p className="dealer-playing">
                  Dealer playing…
                  <span className="dots" aria-hidden="true"><i /><i /><i /></span>
                </p>
              </motion.div>
            )}

            {game.phase === 'complete' && (
              <motion.div key="complete" className="phase" variants={controlVariants} initial="enter" animate="show" exit="exit">
                {rules?.deviationsPracticeMode && game.betSnapshotTC !== null && (() => {
                  const cardsDealt = game.shoeSize - game.shoe.length;
                  const decisionTC = computeTrueCount(runningCount, game.shoeSize, cardsDealt);
                  const betAmount = game.playerHands[0]?.bet ?? 0;
                  const evaluation = evaluateBet(betAmount, rules.betUnit, game.betSnapshotTC);
                  return (
                    <BetSpreadFeedback
                      betTimeTC={game.betSnapshotTC}
                      decisionTC={decisionTC !== game.betSnapshotTC ? decisionTC : null}
                      evaluation={evaluation}
                    />
                  );
                })()}
                <div className="deal-row">
                  <button type="button" className="btn-cta cta-pulse" onClick={handleNextHand}>Next Hand</button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Strategy modal */}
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

      {/* Chart modal */}
      <StrategyChartModal
        isOpen={chartOpen}
        onClose={() => setChartOpen(false)}
        rules={rules}
      />

      {/* Settings modal */}
      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onBackToMenu={onBackToMenu}
      />

      {/* Rebuy modal */}
      <RebuyModal
        isOpen={rebuyOpen}
        onRebuy={(amount) => { game.rebuy(amount); setRebuyOpen(false); }}
        onClose={() => setRebuyOpen(false)}
        onBackToMenu={onBackToMenu}
      />

      {goldVignette && <div className="gold-vignette" aria-hidden="true" />}
    </div>
  );
}
