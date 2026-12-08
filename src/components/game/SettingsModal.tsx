import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import Modal, { ModalHeader } from '../shared/Modal';
import RuleSettings, { SettingsSection } from '../shared/RuleSettings';
import { useStatsStore } from '../../store/statsStore';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onBackToMenu: () => void;
}

export default function SettingsModal({ isOpen, onClose, onBackToMenu }: Props) {
  const resetStats = useStatsStore(s => s.reset);
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <Modal isOpen={isOpen} label="Settings" onClose={onClose} width="min(94vw, 640px)">
      <ModalHeader title="Settings" subtitle="Changes apply on the next hand" onClose={onClose} />

      <div className="modal-body settings-stack">
        <RuleSettings />

        <SettingsSection title="Data">
          <div className="setting-row">
            <span className="setting-label">{confirmReset ? 'Reset every stat?' : 'Reset All Stats'}</span>
            {confirmReset ? (
              <div className="button-pair">
                <button type="button" className="btn btn-danger-solid" onClick={() => { resetStats(); setConfirmReset(false); }}>Confirm</button>
                <button type="button" className="btn" onClick={() => setConfirmReset(false)}>Cancel</button>
              </div>
            ) : (
              <button type="button" className="btn btn-danger" onClick={() => setConfirmReset(true)}>Reset</button>
            )}
          </div>
        </SettingsSection>
      </div>

      <footer className="modal-footer">
        <button type="button" className="btn" onClick={onBackToMenu}>
          <ArrowLeft aria-hidden="true" />
          Back to Menu
        </button>
        <button type="button" className="btn btn-primary" onClick={onClose}>Done</button>
      </footer>
    </Modal>
  );
}
