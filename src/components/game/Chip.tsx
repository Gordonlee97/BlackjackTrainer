/** A casino chip face. Colour comes from `data-value` in CSS; size from `--chip-d`. */
export default function Chip({ value }: { value: number }) {
  return (
    <span className="chip" data-value={value}>
      <span className="chip-face">${value}</span>
    </span>
  );
}
