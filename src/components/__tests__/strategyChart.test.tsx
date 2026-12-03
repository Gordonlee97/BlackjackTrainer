// @vitest-environment jsdom
import './domStubs';
import { afterEach, expect, test } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import StrategyChartModal from '../feedback/StrategyChartModal';
import { DEFAULT_RULES } from '../../strategy/types';
import type { RuleSet } from '../../strategy/types';

afterEach(cleanup);

/** Every row of the chart on screen, as "label|cell|cell…". */
function chartText(): string[] {
  return [...document.querySelectorAll('tbody tr')].map(tr =>
    [...tr.children].map(c => c.textContent).join('|'),
  );
}

const RULE_SETS: [string, Partial<RuleSet>][] = [
  ['H17 surrender', { dealerHitsSoft17: true, surrenderAllowed: true }],
  ['S17 no surrender', { dealerHitsSoft17: false, surrenderAllowed: false }],
];

for (const [name, overrides] of RULE_SETS) {
  for (const deviations of [false, true]) {
    test(`chart cells: ${name}, deviations ${deviations ? 'on' : 'off'}`, async () => {
      render(<StrategyChartModal isOpen onClose={() => {}} rules={{ ...DEFAULT_RULES, ...overrides }} />);
      if (deviations) fireEvent.click(screen.getByText('Deviations'));

      for (const [tab, firstRow] of [['Hard Hands', '17+'], ['Soft Hands', 'A,9'], ['Pairs', 'A,A']]) {
        fireEvent.click(screen.getByText(tab));
        await waitFor(() => expect(chartText()[0]?.startsWith(firstRow)).toBe(true));
        expect(chartText()).toMatchSnapshot(tab);
      }
    });
  }
}
