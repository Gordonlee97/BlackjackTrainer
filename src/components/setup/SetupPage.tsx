import { Play } from 'lucide-react';
import { useSettingsStore } from '../../store/settingsStore';
import RuleSettings from '../shared/RuleSettings';
import { CardFront } from '../game/CardFace';

interface SetupPageProps {
  onStart: () => void;
}

const SHORTCUTS = [['H', 'Hit'], ['S', 'Stand'], ['D', 'Double'], ['P', 'Split'], ['R', 'Surrender'], ['Space', 'Deal / Next']];

export default function SetupPage({ onStart }: SetupPageProps) {
  const useDeviations = useSettingsStore(s => s.rules.useDeviations);

  return (
    <div className="screen setup felt">
      <div className="setup-scroll">
        <header className="setup-hero">
          <div className="hero-cards" aria-hidden="true">
            <div className="card hero-card hero-card-left"><CardFront rank="A" suit="spades" /></div>
            <div className="card hero-card hero-card-right"><CardFront rank="K" suit="hearts" /></div>
          </div>
          <h1 className="setup-title">Blackjack Trainer</h1>
          <p className="setup-tagline">
            {useDeviations ? 'Practice basic strategy + deviations' : 'Practice perfect basic strategy'}
          </p>
        </header>

        <main className="setup-grid">
          <RuleSettings />
        </main>
      </div>

      <footer className="setup-footer">
        <button type="button" className="btn-cta cta-shine" onClick={onStart}>
          <Play aria-hidden="true" fill="currentColor" />
          Start Training
        </button>
        <ul className="shortcuts" aria-label="Keyboard shortcuts">
          {SHORTCUTS.map(([key, action]) => (
            <li key={key}><kbd>{key}</kbd>{action}</li>
          ))}
        </ul>
      </footer>
    </div>
  );
}
