import { ArrowLeft, Wallet } from 'lucide-react';
import Modal, { ModalCloseButton } from '../shared/Modal';

interface Props {
  isOpen: boolean;
  onRebuy: (amount: number) => void;
  onClose: () => void;
  onBackToMenu: () => void;
}

const REBUY_OPTIONS = [500, 1000, 2500];

export default function RebuyModal({ isOpen, onRebuy, onClose, onBackToMenu }: Props) {
  return (
    // This dialog can open by itself, so focus starts on Close: a stray Space must not add money.
    <Modal isOpen={isOpen} label="Add Funds" onClose={onClose} initialFocus=".modal-corner-close" width="min(94vw, 440px)">
      <ModalCloseButton onClick={onClose} className="modal-corner-close" />

      <div className="verdict">
        <span className="verdict-icon" data-tone="warn"><Wallet aria-hidden="true" /></span>
        <h2 className="modal-title">Add Funds</h2>
        <p className="modal-subtitle">Choose an amount to add to your balance</p>
      </div>

      <div className="rebuy-options">
        {REBUY_OPTIONS.map(amount => (
          <button key={amount} type="button" className="btn-cta" onClick={() => onRebuy(amount)}>
            ${amount.toLocaleString()}
          </button>
        ))}
      </div>

      <div className="verdict-actions">
        <button type="button" className="btn btn-quiet" onClick={onBackToMenu}>
          <ArrowLeft aria-hidden="true" />
          Back to Menu
        </button>
      </div>
    </Modal>
  );
}
