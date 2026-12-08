import type { CSSProperties, ReactNode } from 'react';
import { Dialog, DialogBackdrop, DialogContent } from '@ui-sdk/react/dialog';
import { X } from 'lucide-react';

interface ModalProps {
  isOpen: boolean;
  /** Accessible name for the dialog. */
  label: string;
  /** Called on backdrop click and Escape. Omit to make the modal non-dismissible. */
  onClose?: () => void;
  /** Panel width, e.g. 'min(92vw, 720px)'. */
  width: string;
  /** Where focus starts, as a selector. Defaults to the first control. */
  initialFocus?: string;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}

/** Shared modal shell on ui-sdk's Dialog. Motion is CSS: 150ms, no spring (project rule). */
export default function Modal({ isOpen, label, onClose, width, initialFocus, className = '', style, children }: ModalProps) {
  return (
    <Dialog open={isOpen} onOpenChange={open => { if (!open) onClose?.(); }} dismissible={!!onClose}>
      <DialogBackdrop className="modal-backdrop" />
      <DialogContent aria-label={label} initialFocus={initialFocus} className={`modal ${className}`} style={{ width, ...style }}>
        {children}
      </DialogContent>
    </Dialog>
  );
}

/** The close button used in modal headers. 44px hit target. */
export function ModalCloseButton({ onClick, className = '' }: { onClick: () => void; className?: string }) {
  return (
    <button type="button" onClick={onClick} aria-label="Close" className={`icon-btn ${className}`}>
      <X aria-hidden="true" />
    </button>
  );
}

export function ModalHeader({ title, subtitle, onClose }: { title: string; subtitle?: string; onClose: () => void }) {
  return (
    <header className="modal-header">
      <div>
        <h2 className="modal-title">{title}</h2>
        {subtitle && <p className="modal-subtitle">{subtitle}</p>}
      </div>
      <ModalCloseButton onClick={onClose} />
    </header>
  );
}
