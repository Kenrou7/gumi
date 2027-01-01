import { useState } from 'react';

import type { InstallAction } from './installLogic';
import { promptInstall } from './installStore';

/** What a tap on an install control does: the browser dialog, or a modal that explains. */
export function useInstallTap(action: InstallAction) {
  const [modal, setModal] = useState<'ios-steps' | 'unsupported' | null>(null);
  function tap() {
    if (action === 'prompt') {
      promptInstall().catch((cause: unknown) =>
        console.error('No se pudo abrir la instalación', cause),
      );
    } else if (action === 'ios-steps' || action === 'unsupported') {
      setModal(action);
    }
  }
  return { tap, modal, closeModal: () => setModal(null) };
}
