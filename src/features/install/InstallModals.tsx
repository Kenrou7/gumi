import Ionicons from '@expo/vector-icons/Ionicons';
import { Text, View } from 'react-native';

import { useColors } from '@/design/ThemeProvider';
import { PanelModal } from '@/features/schedule/PanelModal';
import { ModalHeader } from '@/ui/ModalHeader';

type StepProps = { icon: keyof typeof Ionicons.glyphMap; number: number; children: string };

function Step({ icon, number, children }: StepProps) {
  const colors = useColors();
  return (
    <View className="min-h-touch flex-row items-center gap-3">
      <Ionicons name={icon} size={26} color={colors.raspberry} accessible={false} />
      <Text className="shrink font-body text-body text-ink">
        {number}. {children}
      </Text>
    </View>
  );
}

/** iPhone and iPad have no install event: the steps go through Safari's Share menu. */
export function IosStepsModal({ onClose }: { onClose: () => void }) {
  return (
    <PanelModal onClose={onClose}>
      <ModalHeader title="Instalar Gumi" onClose={onClose} />
      <Text className="font-body text-body text-inkSoft">
        Abrí gumi.ar en Safari y seguí estos pasos:
      </Text>
      <Step icon="share-outline" number={1}>
        Tocá Compartir, el ícono del cuadrado con la flecha hacia arriba.
      </Step>
      <Step icon="add-circle-outline" number={2}>
        Elegí «Agregar a inicio».
      </Step>
      <Step icon="checkmark-circle-outline" number={3}>
        Tocá «Agregar». Gumi queda en tu pantalla de inicio.
      </Step>
    </PanelModal>
  );
}

/** A browser inside another app (Instagram…) or one with no install support. */
export function UnsupportedBrowserModal({ onClose }: { onClose: () => void }) {
  return (
    <PanelModal onClose={onClose}>
      <ModalHeader title="Instalar Gumi" onClose={onClose} />
      <Text className="font-body text-body text-ink">
        Este navegador no permite instalar Gumi. Abrí gumi.ar en Chrome (Android) o en Safari
        (iPhone) y volvé a probar desde acá.
      </Text>
    </PanelModal>
  );
}
