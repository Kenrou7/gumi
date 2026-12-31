import { MenuRow } from '@/ui/MenuRow';

import { IosStepsModal, UnsupportedBrowserModal } from './InstallModals';
import { useInstallAction } from './installStore';
import { useInstallTap } from './useInstallTap';

/** "Instalar Gumi" in Perfil: nothing at all once installed (or outside the web build). */
export function InstallOption() {
  const action = useInstallAction();
  const { tap, modal, closeModal } = useInstallTap(action);
  if (action === 'hidden') return null;
  return (
    <>
      <MenuRow icon="download-outline" label="Instalar Gumi" onPress={tap} />
      {modal === 'ios-steps' ? <IosStepsModal onClose={closeModal} /> : null}
      {modal === 'unsupported' ? <UnsupportedBrowserModal onClose={closeModal} /> : null}
    </>
  );
}
