import { useState } from 'react';
import { Platform, Text } from 'react-native';

import { SwitchRow } from '@/features/business/BusinessFields';
import { IosStepsModal } from '@/features/install/InstallModals';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';

import { PermissionHelp } from './PermissionHelp';
import { devicePlatform, permissionProblem, settingsView, systemStep } from './pushLogic';
import { usePushDevice } from './usePushDevice';

const TITLE = 'Avisos en este dispositivo';

function Explanation({ children }: { children: string }) {
  return <Text className="font-body text-caption text-inkSoft">{children}</Text>;
}

/** What the "Probar aviso" tap showed: the browser got it, or even that failed. */
function TestOutcome({ outcome }: { outcome: boolean | null | undefined }) {
  if (outcome === undefined) return null;
  const text = outcome
    ? `Mandamos el aviso de prueba. Si no lo ves en pantalla, el navegador lo recibió pero el sistema lo esconde. ${systemStep(devicePlatform(navigator.userAgent))} Revisá también "No molestar".`
    : 'El navegador no pudo mostrar el aviso de prueba. Probá desactivar y volver a activar los avisos.';
  return (
    <Text accessibilityRole="alert" className="font-body text-caption text-ink">
      {text}
    </Text>
  );
}

/** Ajustes: turn push on or off for this browser. Hidden in the native apps (they get their own). */
export function PushSettingsCard() {
  const { state, enable, disable, test, refresh } = usePushDevice();
  const [showSteps, setShowSteps] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [testOutcome, setTestOutcome] = useState<boolean | null | undefined>(undefined);
  if (Platform.OS !== 'web' || !state) return null;

  const view = settingsView(state);

  async function turnOn() {
    const result = await enable();
    setProblem(result === 'enabled' ? null : permissionProblem(result));
  }

  async function sendTest() {
    setTestOutcome(undefined);
    setTestOutcome(await test());
  }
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
            onChange={(on) => void (on ? turnOn() : disable())}
          />
          {problem && !state.subscribed ? <PermissionHelp problem={problem} /> : null}
          {state.subscribed ? (
            <>
              <Button
                label="Probar aviso"
                variant="secondary"
                icon="notifications-outline"
                onPress={() => void sendTest()}
              />
              <TestOutcome outcome={testOutcome} />
            </>
          ) : null}
          <Explanation>
            Se activan y se desactivan en cada dispositivo por separado. Cerrar sesión los frena
            hasta que vuelvas a ingresar.
          </Explanation>
        </>
      ) : null}
      {view === 'blocked' ? (
        <>
          <PermissionHelp problem="Los avisos de Gumi están bloqueados en este navegador." />
          <Button
            label="Ya lo arreglé"
            variant="secondary"
            icon="refresh-outline"
            onPress={refresh}
          />
        </>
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
