// @vitest-environment jsdom
import './domStubs';
import { afterEach, expect, test } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import StrategyChartModal from '../feedback/StrategyChartModal';
import { useStatsStore } from '../../store/statsStore';
import { DEFAULT_RULES } from '../../strategy/types';

afterEach(() => { cleanup(); useStatsStore.getState().reset(); });

/** "row|dealer" for every marked cell of the hard chart. */
function markedCells(): string[] {
  const columns = [...document.querySelectorAll('thead th')].map(th => th.textContent);
  return [...document.querySelectorAll('td[data-weak]')].map(td => {
    const row = td.parentElement!;
    return `${row.firstElementChild!.textContent}|${columns[[...row.children].indexOf(td)]}`;
  });
}

test.each([
  [16, 10, '16|10'],
  [18, 11, '17+|A'],
  [6, 2, '8−|2'],
])('a missed hard %i against %i marks only that cell', (playerTotal, dealerUpcard, cell) => {
  useStatsStore.getState().recordDecision(false, { handType: 'hard', playerTotal, dealerUpcard });
  render(<StrategyChartModal isOpen onClose={() => {}} rules={DEFAULT_RULES} />);
  expect(markedCells()).toEqual([cell]);
});
