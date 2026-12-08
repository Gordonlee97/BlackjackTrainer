import type { ReactNode } from 'react';
import { Field, FieldDescription, FieldLabel } from '@ui-sdk/react/field';
import { Select, SelectContent, SelectItem, SelectItemIndicator, SelectTrigger, SelectValue } from '@ui-sdk/react/select';
import { Slider, SliderControl, SliderIndicator, SliderThumb, SliderTrack } from '@ui-sdk/react/slider';
import { Switch, SwitchThumb } from '@ui-sdk/react/switch';
import { Check, ChevronDown } from 'lucide-react';
import { useSettingsStore } from '../../store/settingsStore';
import { useStatsStore } from '../../store/statsStore';
import { deckCountChange, deviationsChange, deviationsPracticeChange, showCountChange } from '../../store/ruleChanges';
import type { RuleSet } from '../../strategy/types';

/** The rules form shared by the setup page and the in-game settings dialog. */
export default function RuleSettings() {
  const { rules, setRules } = useSettingsStore();
  const drill = rules.deviationsPracticeMode;
  const weakCount = useStatsStore(s => Object.keys(s.spots).length);
  const weakHint = rules.practiceMode !== 'weak' ? undefined
    : drill ? 'Paused during deviations practice.'
    : weakCount === 0 ? 'Nothing missed yet, so all hands are dealt.'
    : `Dealing the ${weakCount === 1 ? 'hand' : `${weakCount} hands`} you've missed.`
      + (rules.useDeviations ? ' Graded on basic strategy, count ignored.' : '');
  const deckOptions = (drill ? [4, 6, 8] : [1, 2, 4, 6, 8])
    .map(n => ({ value: String(n), label: n === 1 ? '1 Deck' : `${n} Decks` }));

  return (
    <>
      <SettingsSection title="Table Rules">
        <SelectRow label="Number of Decks" value={String(rules.numDecks)} items={deckOptions}
          onChange={v => setRules(deckCountChange(Number(v) as RuleSet['numDecks']))} />
        <SelectRow label="Dealer Soft 17" value={rules.dealerHitsSoft17 ? 'hit' : 'stand'}
          items={[{ value: 'stand', label: 'Stands (S17)' }, { value: 'hit', label: 'Hits (H17)' }]}
          onChange={v => setRules({ dealerHitsSoft17: v === 'hit' })} />
        <SwitchRow label="Surrender Allowed" checked={rules.surrenderAllowed} onChange={v => setRules({ surrenderAllowed: v })} />
        <SwitchRow label="Double After Split (DAS)" checked={rules.dasAllowed} onChange={v => setRules({ dasAllowed: v })} />
        <SwitchRow label="Hit Split Aces" checked={rules.hitSplitAces} onChange={v => setRules({ hitSplitAces: v })} />
        <SwitchRow label="Resplit Aces" checked={rules.resplitAces} onChange={v => setRules({ resplitAces: v })} />
      </SettingsSection>

      <div className="settings-stack">
        <SettingsSection title="Training">
          <SelectRow label="Practice Mode" value={rules.practiceMode}
            items={[
              { value: 'all', label: 'All Hands' },
              { value: 'hard', label: 'Hard Totals Only' },
              { value: 'soft', label: 'Soft Totals Only' },
              { value: 'splits', label: 'Splits Only' },
              { value: 'weak', label: 'Weak Spots' },
            ]}
            hint={weakHint}
            onChange={v => setRules({ practiceMode: v as RuleSet['practiceMode'] })} />
          <SelectRow label="Wrong Move" value={rules.wrongMoveAction}
            items={[{ value: 'execute', label: 'Explain, then play' }, { value: 'block', label: 'Block until correct' }]}
            onChange={v => setRules({ wrongMoveAction: v as RuleSet['wrongMoveAction'] })} />
          <SwitchRow label="Use Deviations" checked={rules.useDeviations} disabled={drill}
            hint={drill ? 'Required for deviations practice' : undefined}
            onChange={v => setRules(deviationsChange(v, rules))} />
          <SwitchRow label="Deviations Practice" checked={drill}
            hint="Preset hands and counts that drill index plays and bet spread."
            onChange={v => setRules(deviationsPracticeChange(v, rules))} />
          {drill && (
            <SelectRow label="Bet Unit" value={String(rules.betUnit)}
              items={[5, 10, 25, 50, 100].map(v => ({ value: String(v), label: `$${v}` }))}
              onChange={v => setRules({ betUnit: Number(v) as RuleSet['betUnit'] })} />
          )}
        </SettingsSection>

        <SettingsSection title="Display & Sound">
          <SwitchRow label="Show Hand Totals" checked={rules.showHandTotals} onChange={v => setRules({ showHandTotals: v })} />
          <SelectRow label="Running Count (Hi-Lo)" value={rules.showCount}
            items={[
              ...(drill ? [] : [{ value: 'off', label: 'Off' }]),
              { value: 'always', label: 'Always Visible' },
              { value: 'hover', label: 'Hover to Reveal' },
            ]}
            onChange={v => setRules(showCountChange(v as RuleSet['showCount']))} />
          <VolumeRow value={rules.soundVolume} onChange={v => setRules({ soundVolume: v })} />
        </SettingsSection>
      </div>
    </>
  );
}

export function SettingsSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="settings-section">
      <h3 className="settings-title">{title}</h3>
      <div className="settings-card">{children}</div>
    </section>
  );
}

function SwitchRow({ label, hint, checked, disabled, onChange }: {
  label: string;
  hint?: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <Field className="setting-row setting-row-switch">
      <div className="setting-text">
        <FieldLabel className="setting-label">{label}</FieldLabel>
        {hint && <FieldDescription className="setting-hint">{hint}</FieldDescription>}
      </div>
      <Switch className="switch" checked={checked} disabled={disabled} onCheckedChange={onChange}>
        <SwitchThumb className="switch-thumb" />
      </Switch>
    </Field>
  );
}

function SelectRow({ label, hint, value, items, onChange }: {
  label: string;
  hint?: string;
  value: string;
  items: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <Field className="setting-row">
      <div className="setting-text">
        <FieldLabel className="setting-label">{label}</FieldLabel>
        {hint && <FieldDescription className="setting-hint">{hint}</FieldDescription>}
      </div>
      <Select items={items} value={value} onValueChange={next => { if (typeof next === 'string') onChange(next); }}>
        <SelectTrigger className="select-trigger">
          <SelectValue />
          <ChevronDown aria-hidden="true" />
        </SelectTrigger>
        <SelectContent className="select-content" sideOffset={6}>
          {items.map(item => (
            <SelectItem key={item.value} value={item.value} className="select-item">
              {item.label}
              <SelectItemIndicator className="select-check"><Check aria-hidden="true" /></SelectItemIndicator>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}

function VolumeRow({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  return (
    <Field className="setting-row">
      <FieldLabel className="setting-label">Sound Volume</FieldLabel>
      <div className="volume">
        <Slider className="slider" value={value} onValueChange={next => { if (typeof next === 'number') onChange(next); }}>
          <SliderControl className="slider-control">
            <SliderTrack className="slider-track">
              <SliderIndicator className="slider-indicator" />
              <SliderThumb className="slider-thumb" />
            </SliderTrack>
          </SliderControl>
        </Slider>
        <span className="volume-value">{value}%</span>
      </div>
    </Field>
  );
}
