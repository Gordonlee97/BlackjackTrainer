export type ChartAction =
  | 'H'    // Hit
  | 'S'    // Stand
  | 'D'    // Double if allowed, else Hit
  | 'Ds'   // Double if allowed, else Stand
  | 'P'    // Split
  | 'Ph'   // Split if DAS allowed, else Hit
  | 'Pd'   // Split if DAS allowed, else Double (then Hit)
  | 'Rh'   // Surrender if allowed, else Hit
  | 'Rs'   // Surrender if allowed, else Stand
  | 'Rp';  // Surrender if allowed, else Split

export type FinalAction = 'HIT' | 'STAND' | 'DOUBLE' | 'SPLIT' | 'SURRENDER';

export interface RuleSet {
  numDecks: 1 | 2 | 4 | 6 | 8;
  dealerHitsSoft17: boolean;
  dasAllowed: boolean;
  surrenderAllowed: boolean;
  hitSplitAces: boolean;
  resplitAces: boolean;
  practiceMode: 'all' | 'hard' | 'soft' | 'splits' | 'weak';
  wrongMoveAction: 'execute' | 'block';
  showHandTotals: boolean;
  soundVolume: number; // 0–100
  showCount: 'off' | 'always' | 'hover';
  useDeviations: boolean;
  deviationsPracticeMode: boolean;
  /** One betting unit in dollars, used to grade bet sizing in deviations practice. */
  betUnit: 5 | 10 | 25 | 50 | 100;
}

// Chart: playerValue -> dealerUpcard (2-11, where 11=Ace) -> action
export type StrategyChart = Record<number, Record<number, ChartAction>>;

export interface FullStrategy {
  hard: StrategyChart;
  soft: StrategyChart;
  pairs: StrategyChart;
}

export const DEFAULT_RULES: RuleSet = {
  numDecks: 8,
  dealerHitsSoft17: true,
  dasAllowed: true,
  surrenderAllowed: false,
  hitSplitAces: false,
  resplitAces: true,
  practiceMode: 'all',
  wrongMoveAction: 'block',
  showHandTotals: true,
  soundVolume: 30,
  showCount: 'hover',
  useDeviations: false,
  deviationsPracticeMode: false,
  betUnit: 25,
};
