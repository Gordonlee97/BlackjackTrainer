import { describe, it, expect } from 'vitest';
import { mergePersistedSettings, useSettingsStore } from '../settingsStore';
import { DEFAULT_RULES } from '../../strategy/types';

describe('mergePersistedSettings', () => {
  it('fills rules added since the settings were saved with their defaults', () => {
    const saved = { rules: { numDecks: 6, dealerHitsSoft17: false } };
    const merged = mergePersistedSettings(saved, useSettingsStore.getState());
    expect(merged.rules.numDecks).toBe(6);
    expect(merged.rules.dealerHitsSoft17).toBe(false);
    expect(merged.rules.betUnit).toBe(DEFAULT_RULES.betUnit);
  });

  it('keeps the current state when nothing was saved', () => {
    const current = useSettingsStore.getState();
    expect(mergePersistedSettings(undefined, current).rules).toEqual(current.rules);
  });

  it('replaces saved values that are out of range or the wrong type with defaults', () => {
    const saved = {
      rules: {
        numDecks: 3,
        dealerHitsSoft17: 'yes',
        practiceMode: 'pairs',
        soundVolume: 250,
        betUnit: 7,
        showCount: null,
        dasAllowed: false,
      },
    };
    const { rules } = mergePersistedSettings(saved, useSettingsStore.getState());
    expect(rules.numDecks).toBe(DEFAULT_RULES.numDecks);
    expect(rules.dealerHitsSoft17).toBe(DEFAULT_RULES.dealerHitsSoft17);
    expect(rules.practiceMode).toBe(DEFAULT_RULES.practiceMode);
    expect(rules.soundVolume).toBe(DEFAULT_RULES.soundVolume);
    expect(rules.betUnit).toBe(DEFAULT_RULES.betUnit);
    expect(rules.showCount).toBe(DEFAULT_RULES.showCount);
    expect(rules.dasAllowed).toBe(false); // valid values survive
  });

  it('ignores saved keys that are not rules', () => {
    const saved = { rules: { numDecks: 6, bogus: 1 } };
    const { rules } = mergePersistedSettings(saved, useSettingsStore.getState());
    expect(rules).not.toHaveProperty('bogus');
  });

  it('ignores a saved rules value that is not an object', () => {
    const current = useSettingsStore.getState();
    expect(mergePersistedSettings({ rules: 'corrupt' }, current).rules).toEqual(current.rules);
  });

  it('turns deviations practice off when the saved rules cannot support it', () => {
    const saved = { rules: { numDecks: 2, useDeviations: true, deviationsPracticeMode: true } };
    const { rules } = mergePersistedSettings(saved, useSettingsStore.getState());
    expect(rules.deviationsPracticeMode).toBe(false);
  });
});
