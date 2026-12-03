import type { Rank, Suit } from '../../engine/types';

const SUIT_SYMBOLS: Record<Suit, string> = {
  hearts: '♥︎',
  diamonds: '♦︎',
  clubs: '♣︎',
  spades: '♠︎',
};

// Pip positions as [x%, y%] of the card face; pips below the middle print upside down.
const L = 32, C = 50, R = 68;
const SIDES_4: [number, number][] = [[L, 22], [R, 22], [L, 40.7], [R, 40.7], [L, 59.3], [R, 59.3], [L, 78], [R, 78]];
const PIPS: Partial<Record<Rank, [number, number][]>> = {
  '2': [[C, 22], [C, 78]],
  '3': [[C, 22], [C, 50], [C, 78]],
  '4': [[L, 22], [R, 22], [L, 78], [R, 78]],
  '5': [[L, 22], [R, 22], [C, 50], [L, 78], [R, 78]],
  '6': [[L, 22], [R, 22], [L, 50], [R, 50], [L, 78], [R, 78]],
  '7': [[L, 22], [R, 22], [C, 36], [L, 50], [R, 50], [L, 78], [R, 78]],
  '8': [[L, 22], [R, 22], [C, 36], [L, 50], [R, 50], [C, 64], [L, 78], [R, 78]],
  '9': [...SIDES_4, [C, 50]],
  '10': [...SIDES_4, [C, 31.3], [C, 68.7]],
};

export function CardFront({ rank, suit }: { rank: Rank; suit: Suit }) {
  const symbol = SUIT_SYMBOLS[suit];
  const red = suit === 'hearts' || suit === 'diamonds';
  const pips = PIPS[rank];

  return (
    <div className={`card-front ${red ? 'card-red' : ''}`} role="img" aria-label={`${rank} of ${suit}`}>
      <div className="card-corner" aria-hidden="true"><span>{rank}</span><span>{symbol}</span></div>
      {pips ? (
        pips.map(([x, y]) => (
          <span key={`${x}-${y}`} aria-hidden="true" className={`card-pip ${y > 50 ? 'card-pip-flipped' : ''}`} style={{ left: `${x}%`, top: `${y}%` }}>
            {symbol}
          </span>
        ))
      ) : rank === 'A' ? (
        <span aria-hidden="true" className="card-ace">{symbol}</span>
      ) : (
        <div aria-hidden="true" className="card-court"><span className="card-court-rank">{rank}</span><span>{symbol}</span></div>
      )}
      <div className="card-corner card-corner-bottom" aria-hidden="true"><span>{rank}</span><span>{symbol}</span></div>
    </div>
  );
}

export function CardBack() {
  return (
    <div className="card-back" role="img" aria-label="Face-down card">
      <div className="card-back-inner"><span aria-hidden="true">{SUIT_SYMBOLS.spades}</span></div>
    </div>
  );
}
