import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { RuleSet } from '../strategy/types';
import { DEFAULT_RULES } from '../strategy/types';

interface SettingsState {
  rules: RuleSet;
  setRules: (rules: Partial<RuleSet>) => void;
  resetRules: () => void;
}

const isBoolean = (v: unknown) => typeof v === 'boolean';
const oneOf = (allowed: readonly unknown[]) => (v: unknown) => allowed.includes(v);

/** One check per rule; typing it by RuleSet makes a new rule fail to compile until it has one. */
const RULE_VALIDATORS: Record<keyof RuleSet, (v: unknown) => boolean> = {
  numDecks: oneOf([1, 2, 4, 6, 8]),
  dealerHitsSoft17: isBoolean,
  dasAllowed: isBoolean,
  surrenderAllowed: isBoolean,
  hitSplitAces: isBoolean,
  resplitAces: isBoolean,
  practiceMode: oneOf(['all', 'hard', 'soft', 'splits']),
  wrongMoveAction: oneOf(['execute', 'block']),
  showHandTotals: isBoolean,
  soundVolume: (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 100,
  showCount: oneOf(['off', 'always', 'hover']),
  useDeviations: isBoolean,
  deviationsPracticeMode: isBoolean,
  betUnit: oneOf([5, 10, 25, 50, 100]),
};

/** Keeps only the saved rules that are known and valid; anything else falls back to its default. */
function validSavedRules(saved: unknown): Partial<RuleSet> {
  if (typeof saved !== 'object' || saved === null) return {};
  const entries = Object.entries(saved).filter(
    ([key, value]) => Object.hasOwn(RULE_VALIDATORS, key) && RULE_VALIDATORS[key as keyof RuleSet](value),
  );
  return Object.fromEntries(entries) as Partial<RuleSet>;
}

/** The deviations drill needs deviations on and a shoe of at least 4 decks. */
function enforceRuleInvariants(rules: RuleSet): RuleSet {
  if (rules.deviationsPracticeMode && (!rules.useDeviations || rules.numDecks < 4)) {
    return { ...rules, deviationsPracticeMode: false };
  }
  return rules;
}

/**
 * Saved settings come from localStorage, so each rule is checked before use. They may also
 * predate rules added later, and persist's default merge is shallow, so rules merge deeply.
 */
export function mergePersistedSettings(persisted: unknown, current: SettingsState): SettingsState {
  const saved = (typeof persisted === 'object' && persisted !== null ? persisted : {}) as { rules?: unknown };
  const rules = enforceRuleInvariants({ ...DEFAULT_RULES, ...current.rules, ...validSavedRules(saved.rules) });
  return { ...current, rules };
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      rules: DEFAULT_RULES,
      setRules: (partial) =>
        set((state) => ({ rules: enforceRuleInvariants({ ...state.rules, ...partial }) })),
      resetRules: () => set({ rules: DEFAULT_RULES }),
    }),
    { name: 'blackjack-settings', merge: mergePersistedSettings }
  )
);
