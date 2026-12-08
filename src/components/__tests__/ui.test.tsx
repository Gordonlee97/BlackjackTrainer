// @vitest-environment jsdom
import './domStubs';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createAgent } from '@ui-sdk/react/agent';
import Card from '../game/Card';
import PlayerHand from '../game/PlayerHand';
import RebuyModal from '../game/RebuyModal';
import SettingsModal from '../game/SettingsModal';
import StrategyModal from '../feedback/StrategyModal';
import { useSettingsStore } from '../../store/settingsStore';
import { DEFAULT_RULES } from '../../strategy/types';

beforeEach(() => useSettingsStore.setState({ rules: DEFAULT_RULES }));
afterEach(cleanup);

const noop = () => {};

const splitHand = (result: 'win' | 'lose') => ({
  cards: [{ rank: '8' as const, suit: 'spades' as const, faceUp: true }, { rank: '9' as const, suit: 'hearts' as const, faceUp: true }],
  bet: 10, isDoubled: false, isSplit: true, isComplete: true, result,
});

test('a losing split hand gets no winner glow when the other hand wins', () => {
  const { container } = render(
    <PlayerHand hand={splitHand('lose')} isActive={false} handIndex={1} totalHands={2} showHandTotals resultPayoff="win" />,
  );
  expect(container.querySelector('.card-row-won')).toBeNull();
});

test('a split hand that busted stays dimmed while the next one is played', () => {
  const { container } = render(
    <PlayerHand hand={splitHand('lose')} isActive={false} handIndex={0} totalHands={2} showHandTotals />,
  );
  expect(container.querySelector('.hand-waiting')).toBeTruthy();
});

test('settings are exposed as named switches and a slider, and a switch changes the rule', () => {
  render(<SettingsModal isOpen onClose={noop} onBackToMenu={noop} />);

  const surrender = screen.getByRole('switch', { name: 'Surrender Allowed' });
  expect(surrender.getAttribute('aria-checked')).toBe('false');
  fireEvent.click(surrender);

  expect(useSettingsStore.getState().rules.surrenderAllowed).toBe(true);
  expect(screen.getByRole('slider', { name: 'Sound Volume' })).toBeTruthy();
});

test('clicking a setting label flips it', () => {
  render(<SettingsModal isOpen onClose={noop} onBackToMenu={noop} />);
  fireEvent.click(screen.getByText('Show Hand Totals'));
  expect(useSettingsStore.getState().rules.showHandTotals).toBe(false);
});

test('use deviations is locked on while the drill is running', () => {
  useSettingsStore.setState({ rules: { ...DEFAULT_RULES, useDeviations: true, deviationsPracticeMode: true } });
  render(<SettingsModal isOpen onClose={noop} onBackToMenu={noop} />);

  fireEvent.click(screen.getByRole('switch', { name: 'Use Deviations' }));
  expect(useSettingsStore.getState().rules.useDeviations).toBe(true);
});

test('Escape closes the settings dialog', () => {
  const onClose = vi.fn();
  render(<SettingsModal isOpen onClose={onClose} onBackToMenu={noop} />);
  fireEvent.keyDown(screen.getByRole('dialog', { name: 'Settings' }), { key: 'Escape' });
  expect(onClose).toHaveBeenCalledTimes(1);
});

test('the block-mode wrong-move dialog cannot be dismissed with Escape', () => {
  const onClose = vi.fn();
  render(
    <StrategyModal
      isOpen blockMode playerAction="HIT" correctAction="STAND" handType="hard"
      playerTotal={20} dealerUpcard={3} onClose={onClose} onForceCorrect={noop} onPlayAnyways={noop}
    />,
  );
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
  expect(onClose).not.toHaveBeenCalled();
  expect(screen.getByRole('button', { name: 'Try Again' })).toBeTruthy();
});

test('a face-up card does not also announce its back', () => {
  render(<Card card={{ rank: 'K', suit: 'hearts', faceUp: true }} />);
  expect(screen.queryByRole('img', { name: 'Face-down card' })).toBeNull();
});

test('the add-funds dialog does not focus an amount, so a stray Space cannot add money', async () => {
  const onRebuy = vi.fn();
  render(<RebuyModal isOpen onRebuy={onRebuy} onClose={noop} onBackToMenu={noop} />);
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Close' })));
});

const agent = createAgent();

test('an agent can find and change every setting', async () => {
  render(<SettingsModal isOpen onClose={noop} onBackToMenu={noop} />);

  const entries = agent.snapshot().filter(e => !e.offPage && e.component !== 'more');
  for (const entry of entries) expect(entry.label, `${entry.component} ${entry.ref} has no name`).toBeTruthy();
  const labels = entries.map(e => e.label);
  for (const label of ['Number of Decks', 'Dealer Soft 17', 'Surrender Allowed', 'Practice Mode', 'Sound Volume']) {
    expect(labels).toContain(label);
  }

  let result!: Awaited<ReturnType<typeof agent.act>>;
  await act(async () => {
    result = await agent.act({
      steps: [
        { ref: 'Number of Decks', action: 'setValue', args: ['2 Decks'] },
        { ref: 'Surrender Allowed', action: 'toggle' },
      ],
    });
  });
  expect(result.ok, result.error?.message).toBe(true);
  expect(useSettingsStore.getState().rules).toMatchObject({ numDecks: 2, surrenderAllowed: true });
});
