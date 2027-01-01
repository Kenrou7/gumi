import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { Text, View, useWindowDimensions } from 'react-native';

import { useAuth } from '@/features/auth/AuthProvider';
import { tabBarPositionFor } from '@/navigation/tabBarPlacement';
import { Button } from '@/ui/Button';
import { IconButton } from '@/ui/IconButton';

import { IosStepsModal, UnsupportedBrowserModal } from './InstallModals';
import { INSTALL_BANNER_KEY, showInstallBanner } from './installLogic';
import { useInstallAction } from './installStore';
import { useInstallTap } from './useInstallTap';

/** Small notice in the Agenda, phones with a session only; closed once, it stays closed. */
export function InstallBanner() {
  const action = useInstallAction();
  const { access } = useAuth();
  const { width } = useWindowDimensions();
  const { tap, modal, closeModal } = useInstallTap(action);
  // null while reading storage: showing it first and hiding it after would flash.
  const [dismissed, setDismissed] = useState<boolean | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(INSTALL_BANNER_KEY)
      .then((value) => setDismissed(value === '1'))
      .catch((cause: unknown) => {
        console.error('No se pudo leer el aviso de instalación', cause);
        setDismissed(true);
      });
  }, []);

  function dismiss() {
    setDismissed(true);
    AsyncStorage.setItem(INSTALL_BANNER_KEY, '1').catch((cause: unknown) =>
      console.error('No se pudo guardar el aviso de instalación', cause),
    );
  }

  const visible =
    dismissed === false &&
    showInstallBanner(action, {
      signedIn: access.status === 'ready',
      isPhone: tabBarPositionFor(width) === 'bottom',
      dismissed: false,
    });
  if (!visible) return null;
  return (
    <>
      <View className="flex-row items-center gap-2 rounded-card border-2 border-hairline bg-surface py-2 pl-4 pr-1">
        <Text className="shrink grow font-body text-body text-ink">
          Instalá Gumi en tu celular.
        </Text>
        <Button label="Instalar" variant="secondary" icon="download-outline" onPress={tap} />
        <IconButton icon="close" label="Cerrar aviso" onPress={dismiss} />
      </View>
      {modal === 'ios-steps' ? <IosStepsModal onClose={closeModal} /> : null}
      {modal === 'unsupported' ? <UnsupportedBrowserModal onClose={closeModal} /> : null}
    </>
  );
}
