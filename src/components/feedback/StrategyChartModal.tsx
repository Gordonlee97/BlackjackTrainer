import { Tabs, TabsList, TabsPanel, TabsTab } from '@ui-sdk/react/tabs';
import { Switch, SwitchThumb } from '@ui-sdk/react/switch';
import Modal, { ModalHeader } from '../shared/Modal';
import { useState, useMemo } from 'react';
import { buildStrategy } from '../../strategy/charts';
import { getDeviations } from '../../strategy/deviations';
import { useStatsStore } from '../../store/statsStore';
import type { RuleSet, ChartAction } from '../../strategy/types';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  rules: RuleSet;
}

type TabId = 'hard' | 'soft' | 'pairs';
type DisplayAction = 'H' | 'S' | 'D' | 'P' | 'R';

const DEALER_COLS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const DEALER_LABELS: Record<number, string> = {
  2: '2', 3: '3', 4: '4', 5: '5', 6: '6',
  7: '7', 8: '8', 9: '9', 10: '10', 11: 'A',
};

const HARD_ROWS = [
  { key: 17, label: '17+' },
  { key: 16, label: '16' },
  { key: 15, label: '15' },
  { key: 14, label: '14' },
  { key: 13, label: '13' },
  { key: 12, label: '12' },
  { key: 11, label: '11' },
  { key: 10, label: '10' },
  { key: 9,  label: '9' },
  { key: 8,  label: '8\u2212' },
];

const SOFT_ROWS = [
  { key: 20, label: 'A,9' },
  { key: 19, label: 'A,8' },
  { key: 18, label: 'A,7' },
  { key: 17, label: 'A,6' },
  { key: 16, label: 'A,5' },
  { key: 15, label: 'A,4' },
  { key: 14, label: 'A,3' },
  { key: 13, label: 'A,2' },
];

const PAIR_ROWS = [
  { key: 11, label: 'A,A' },
  { key: 10, label: '10,10' },
  { key: 9,  label: '9,9' },
  { key: 8,  label: '8,8' },
  { key: 7,  label: '7,7' },
  { key: 6,  label: '6,6' },
  { key: 5,  label: '5,5' },
  { key: 4,  label: '4,4' },
  { key: 3,  label: '3,3' },
  { key: 2,  label: '2,2' },
];

const TABS: { id: TabId; label: string }[] = [
  { id: 'hard',  label: 'Hard Hands' },
  { id: 'soft',  label: 'Soft Hands' },
  { id: 'pairs', label: 'Pairs' },
];

const LEGEND: [DisplayAction, string][] = [
  ['H', 'Hit'],
  ['S', 'Stand'],
  ['D', 'Double'],
  ['P', 'Split'],
  ['R', 'Surrender'],
];

function resolveAction(action: ChartAction, rules: RuleSet): DisplayAction {
  switch (action) {
    case 'H':  return 'H';
    case 'S':  return 'S';
    case 'D':  return 'D';
    case 'Ds': return 'D';
    case 'P':  return 'P';
    case 'Ph': return rules.dasAllowed ? 'P' : 'H';
    case 'Pd': return rules.dasAllowed ? 'P' : 'D';
    case 'Rh': return rules.surrenderAllowed ? 'R' : 'H';
    case 'Rs': return rules.surrenderAllowed ? 'R' : 'S';
    case 'Rp': return rules.surrenderAllowed ? 'R' : 'P';
  }
}

/* Deviation chart overlay */

interface DeviationDisplay {
  threshold: number;
  direction: 'gte' | 'lte';
  action: ChartAction;
  usesRunningCount?: boolean;
}

type DeviationMap = Map<string, DeviationDisplay[]>;

const SURRENDER_ACTIONS: ChartAction[] = ['Rh', 'Rs', 'Rp'];

function buildDeviationMap(rules: RuleSet): DeviationMap {
  const deviations = getDeviations(rules);
  const map: DeviationMap = new Map();

  for (const d of deviations) {
    // Skip surrender-action deviations when surrender isn't available
    if (SURRENDER_ACTIONS.includes(d.action) && !rules.surrenderAllowed) continue;
    // Skip no-surrender-only deviations when surrender IS available
    if (d.onlyIfNoSurrender && rules.surrenderAllowed) continue;

    const key = `${d.handType}:${d.playerTotal}:${d.dealerUp}`;
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push({
      threshold: d.threshold,
      direction: d.direction,
      action: d.action,
      usesRunningCount: d.usesRunningCount,
    });
  }

  return map;
}

/**
 * Format deviation index in BJA notation:
 *   3+  = TC 3 or higher
 *  -1-  = TC -1 or lower
 *   0+  = any positive running count (RC > 0)
 *   0−  = any negative running count (RC < 0)
 */
function formatIndex(threshold: number, direction: 'gte' | 'lte', usesRunningCount?: boolean): string {
  if (usesRunningCount) {
    return direction === 'gte' ? '0+' : '0\u2212';
  }
  const suffix = direction === 'gte' ? '+' : '\u2212';
  return `${threshold}${suffix}`;
}

/** Chart cells holding a missed hand. The "8−" and "17+" rows each stand for several hard totals. */
function weakCells(keys: string[]): Set<string> {
  return new Set(keys.map(key => {
    const [handType, total, up] = key.split(':');
    const row = handType === 'hard' ? Math.min(17, Math.max(8, Number(total))) : Number(total);
    return `${handType}:${row}:${up}`;
  }));
}

/** Check if a deviation produces a different resolved action than the base chart */
function isEffectiveDeviation(dev: DeviationDisplay, baseAction: ChartAction, rules: RuleSet): boolean {
  return resolveAction(dev.action, rules) !== resolveAction(baseAction, rules);
}

export default function StrategyChartModal({ isOpen, onClose, rules }: Props) {
  const [activeTab, setActiveTab] = useState<TabId>('hard');
  const [showDeviations, setShowDeviations] = useState(false);
  const strategy = useMemo(() => buildStrategy(rules), [rules]);
  const deviationMap = useMemo(() => buildDeviationMap(rules), [rules]);
  const spots = useStatsStore(s => s.spots);
  const weak = weakCells(Object.keys(spots));

  const canShowDeviations = rules.numDecks >= 4;
  const deviationsOn = showDeviations && canShowDeviations;

  const rulesDesc = [
    `${rules.numDecks} Deck${rules.numDecks !== 1 ? 's' : ''}`,
    rules.dealerHitsSoft17 ? 'H17' : 'S17',
    rules.dasAllowed ? 'DAS' : 'No DAS',
    rules.surrenderAllowed ? 'Surrender' : 'No Surrender',
  ].join(' · ');

  return (
    <Modal isOpen={isOpen} label="Strategy chart" onClose={onClose} width="min(96vw, 920px)" className="chart-modal">
      <ModalHeader title={deviationsOn ? 'Deviation Chart' : 'Perfect Basic Strategy'} subtitle={rulesDesc} onClose={onClose} />

      <Tabs value={activeTab} onValueChange={next => setActiveTab(next as TabId)} className="chart-tabs">
        <div className="chart-toolbar">
          <TabsList className="segmented" aria-label="Hand type">
            {TABS.map(tab => <TabsTab key={tab.id} value={tab.id} className="segment">{tab.label}</TabsTab>)}
          </TabsList>
          {canShowDeviations && (
            <label className="chart-toggle">
              <Switch className="switch switch-sm" checked={showDeviations} onCheckedChange={setShowDeviations}>
                <SwitchThumb className="switch-thumb" />
              </Switch>
              <span>Deviations</span>
            </label>
          )}
        </div>

        {TABS.map(tab => (
          <TabsPanel key={tab.id} value={tab.id} className="chart-scroll">
            <p className="chart-caption">Dealer's up card</p>
            <table className="chart-table">
              <colgroup>
                <col className="chart-row-col" />
                {DEALER_COLS.map(d => <col key={d} />)}
              </colgroup>
              <thead>
                <tr>
                  <th />
                  {DEALER_COLS.map(d => <th key={d} scope="col">{DEALER_LABELS[d]}</th>)}
                </tr>
              </thead>
              <tbody>
                {(tab.id === 'hard' ? HARD_ROWS : tab.id === 'soft' ? SOFT_ROWS : PAIR_ROWS).map(row => {
                  const rowData = strategy[tab.id][row.key] ?? {};
                  return (
                    <tr key={row.key}>
                      <th scope="row">{row.label}</th>
                      {DEALER_COLS.map(d => {
                        const rawAction = rowData[d];
                        if (rawAction === undefined) return <td key={d} />;
                        const isWeak = weak.has(`${tab.id}:${row.key}:${d}`);
                        return (
                          <td key={d} data-weak={isWeak || undefined}>
                            {isWeak && <span className="sr-only">Missed: </span>}
                            <ChartCell
                              rawAction={rawAction}
                              rules={rules}
                              handType={tab.id}
                              playerTotal={row.key}
                              dealerUp={d}
                              showDeviations={deviationsOn}
                              deviationMap={deviationMap}
                            />
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </TabsPanel>
        ))}
      </Tabs>

      <ul className="chart-legend">
        {LEGEND.map(([key, name]) => (
          <li key={key}><span className="cell cell-key" data-action={key}>{key}</span>{name}</li>
        ))}
        {deviationsOn && (
          <li><span className="cell cell-key cell-dev" data-action="H">#</span>Deviation Index</li>
        )}
        {/* Always rendered so the legend doesn't reflow once something is missed */}
        <li className={weak.size ? '' : 'invisible'}><span className="cell cell-key cell-weak" />You've missed</li>
      </ul>
    </Modal>
  );
}

/* Individual chart cell */

interface ChartCellProps {
  rawAction: ChartAction;
  rules: RuleSet;
  handType: TabId;
  playerTotal: number;
  dealerUp: number;
  showDeviations: boolean;
  deviationMap: DeviationMap;
}

function ChartCell({ rawAction, rules, handType, playerTotal, dealerUp, showDeviations, deviationMap }: ChartCellProps) {
  const resolved = resolveAction(rawAction, rules);

  // Check for deviations on this cell
  const deviationKey = `${handType}:${playerTotal}:${dealerUp}`;
  const devs = showDeviations ? deviationMap.get(deviationKey) : undefined;
  const effectiveDevs = devs?.filter(d => isEffectiveDeviation(d, rawAction, rules));

  if (!effectiveDevs || effectiveDevs.length === 0) {
    return <div className="cell" data-action={resolved}>{resolved}</div>;
  }

  // One index, or two stacked, coloured by the higher-threshold deviation
  const sorted = [...effectiveDevs].sort((a, b) => a.threshold - b.threshold);
  const primaryDev = sorted[sorted.length - 1];
  return (
    <div className={`cell cell-dev ${sorted.length > 1 ? 'cell-dev-multi' : ''}`} data-action={resolveAction(primaryDev.action, rules)}>
      {sorted.map((dev, i) => (
        <span key={i}>{formatIndex(dev.threshold, dev.direction, dev.usesRunningCount)}</span>
      ))}
    </div>
  );
}
