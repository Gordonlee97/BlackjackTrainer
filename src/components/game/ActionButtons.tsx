import { ChevronsUp, CirclePlus, Flag, Hand, Split } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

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
        <ActionButton kind="hit" label="Hit" shortcut="H" icon={CirclePlus} disabled={disabled || !canHit} onClick={onHit} />
        <ActionButton kind="stand" label="Stand" shortcut="S" icon={Hand} disabled={disabled} onClick={onStand} />
      </div>
      <div className="action-row">
        <ActionButton kind="double" label="Double" shortcut="D" icon={ChevronsUp} disabled={disabled || !canDouble} onClick={onDouble} />
        <ActionButton kind="split" label="Split" shortcut="P" icon={Split} disabled={disabled || !canSplit} onClick={onSplit} />
        <ActionButton kind="surrender" label="Surrender" shortcut="R" icon={Flag} disabled={disabled || !canSurrender} onClick={onSurrender} />
      </div>
    </div>
  );
}

function ActionButton({ kind, label, shortcut, icon: Icon, disabled, onClick }: {
  kind: 'hit' | 'stand' | 'double' | 'split' | 'surrender';
  label: string;
  shortcut: string;
  icon: LucideIcon;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button type="button" className="action-btn" data-action={kind} disabled={disabled} onClick={onClick} aria-keyshortcuts={shortcut}>
      <Icon aria-hidden="true" />
      <span className="action-label">{label}</span>
      <kbd aria-hidden="true">{shortcut}</kbd>
    </button>
  );
}
