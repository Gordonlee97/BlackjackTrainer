interface ActionButtonsProps {
  onHit: () => void;
  onStand: () => void;
  onDouble: () => void;
  onSplit: () => void;
  onSurrender: () => void;
  canHit: boolean;
  canDouble: boolean;
  canSplit: boolean;
  canSurrender: boolean;
  disabled: boolean;
}

export default function ActionButtons({
  onHit, onStand, onDouble, onSplit, onSurrender,
  canHit, canDouble, canSplit, canSurrender, disabled,
}: ActionButtonsProps) {
  return (
    <div className="action-buttons">
      <div className="action-row">
        <ActionButton kind="hit" label="Hit" shortcut="H" disabled={disabled || !canHit} onClick={onHit} />
        <ActionButton kind="stand" label="Stand" shortcut="S" disabled={disabled} onClick={onStand} />
      </div>
      <div className="action-row">
        <ActionButton kind="double" label="Double" shortcut="D" disabled={disabled || !canDouble} onClick={onDouble} />
        <ActionButton kind="split" label="Split" shortcut="P" disabled={disabled || !canSplit} onClick={onSplit} />
        <ActionButton kind="surrender" label="Surrender" shortcut="R" disabled={disabled || !canSurrender} onClick={onSurrender} />
      </div>
    </div>
  );
}

function ActionButton({ kind, label, shortcut, disabled, onClick }: {
  kind: 'hit' | 'stand' | 'double' | 'split' | 'surrender';
  label: string;
  shortcut: string;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button type="button" className="action-btn" data-action={kind} disabled={disabled} onClick={onClick} aria-keyshortcuts={shortcut}>
      <span className="action-label">{label}</span>
      <kbd aria-hidden="true">{shortcut}</kbd>
    </button>
  );
}
