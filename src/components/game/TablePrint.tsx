/** The rules printed on the felt, as on a real layout. */
export default function TablePrint({ hitsSoft17, covered }: { hitsSoft17: boolean; covered: boolean }) {
  return (
    <svg className={`table-print ${covered ? 'faded' : ''}`} viewBox="0 0 800 84" aria-hidden="true">
      <path id="print-arc" d="M 20 30 Q 400 86 780 30" fill="none" />
      <path className="print-line" d="M 20 44 Q 400 100 780 44" />
      <path className="print-line" d="M 20 3 Q 400 59 780 3" />
      <text className="print-text">
        <textPath href="#print-arc" startOffset="50%" textAnchor="middle">
          Blackjack pays 3 to 2 · {hitsSoft17 ? 'Dealer hits soft 17' : 'Dealer stands on all 17s'}
        </textPath>
      </text>
    </svg>
  );
}
