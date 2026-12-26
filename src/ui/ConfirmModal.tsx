import { ConfirmChoice } from '@/features/schedule/ConfirmChoice';
import { PanelModal } from '@/features/schedule/PanelModal';

import { ModalHeader } from './ModalHeader';

type Props = {
  title: string;
  message: string;
  /** Says the action ("Sí, desvincular"), never a bare "Aceptar". */
  confirmLabel: string;
  /** Says what staying means ("No, dejarla"): "Cancelar" reads as cancelling something. */
  dismissLabel: string;
  busy?: boolean;
  onConfirm: () => void;
  onClose: () => void;
};

/** A yes/no question in a modal with the X at the top right, instead of a block inside the screen. */
export function ConfirmModal({
  title,
  message,
  confirmLabel,
  dismissLabel,
  busy = false,
  onConfirm,
  onClose,
}: Props) {
  return (
    <PanelModal onClose={busy ? () => undefined : onClose}>
      <ModalHeader title={title} disabled={busy} onClose={onClose} />
      <ConfirmChoice
        message={message}
        confirmLabel={confirmLabel}
        dismissLabel={dismissLabel}
        busy={busy}
        onConfirm={onConfirm}
        onDismiss={onClose}
      />
    </PanelModal>
  );
}
