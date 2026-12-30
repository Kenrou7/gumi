import { useState } from 'react';
import { Platform, Text } from 'react-native';

import { SwitchRow } from '@/features/business/BusinessFields';
import { IosStepsModal } from '@/features/install/InstallModals';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';

import { settingsView } from './pushLogic';
import { usePushDevice } from './usePushDevice';

const TITLE = 'Avisos en este dispositivo';

function Explanation({ children }: { children: string }) {
  return <Text className="font-body text-caption text-inkSoft">{children}</Text>;
}

/** Ajustes: turn push on or off for this browser. Hidden in the native apps (they get their own). */
export function PushSettingsCard() {
  const { state, enable, disable } = usePushDevice();
  const [showSteps, setShowSteps] = useState(false);
  if (Platform.OS !== 'web' || !state) return null;

  const view = settingsView(state);
  return (
    <Card>
      <Text accessibilityRole="header" className="font-heading text-lead text-ink">
        {TITLE}
      </Text>
      {view === 'toggle' ? (
        <>
          <SwitchRow
            title="Recibir avisos"
            detail={
              state.subscribed
                ? 'Activados: te avisamos al instante y 30 minutos antes de cada reserva.'
                : 'Te avisamos al instante y 30 minutos antes de cada reserva, aunque la app esté cerrada.'
            }
            accessibilityLabel="Recibir avisos en este dispositivo"
            value={state.subscribed}
            onChange={(on) => void (on ? enable() : disable())}
          />
          <Explanation>
            Se activan y se desactivan en cada dispositivo por separado. Cerrar sesión los frena
            hasta que vuelvas a ingresar.
          </Explanation>
        </>
      ) : null}
      {view === 'blocked' ? (
        <Explanation>
          Bloqueaste los avisos de Gumi en este navegador. Para activarlos, permitilos desde los
          permisos del sitio (el candado junto a la dirección) y volvé a abrir esta pantalla.
        </Explanation>
      ) : null}
      {view === 'install' ? (
        <>
          <Explanation>
            En iPhone y iPad los avisos funcionan solo si agregás Gumi a la pantalla de inicio.
            Instalala y activá los avisos desde acá, ya dentro de la app.
          </Explanation>
          <Button
            label="Cómo instalar Gumi"
            variant="secondary"
            icon="download-outline"
            onPress={() => setShowSteps(true)}
          />
          {showSteps ? <IosStepsModal onClose={() => setShowSteps(false)} /> : null}
        </>
      ) : null}
      {view === 'unsupported' ? (
        <Explanation>
          Este navegador no permite avisos. Probá con Chrome, Edge o Firefox, o con Safari si
          instalaste Gumi en tu iPhone.
        </Explanation>
      ) : null}
    </Card>
  );
}
