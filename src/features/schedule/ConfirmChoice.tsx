import { Text, View } from 'react-native';

import { Button } from '@/ui/Button';

type Props = {
  message: string;
  /** Says the action ("Sí, borrar"), never a bare "Aceptar". */
  confirmLabel: string;
  /** Says what staying means ("No, dejarla"), never "Cancelar" (it reads as cancelling the class). */
  dismissLabel: string;
  busy: boolean;
  onConfirm: () => void;
  onDismiss: () => void;
};

/** Inline confirmation inside the class panel: what will happen and two explicit answers. */
export function ConfirmChoice({
  message,
  confirmLabel,
  dismissLabel,
  busy,
  onConfirm,
  onDismiss,
}: Props) {
  return (
    <View className="gap-2">
      <Text className="font-body text-body text-ink">{message}</Text>
      <View className="flex-row flex-wrap gap-2">
        <Button label={confirmLabel} loading={busy} onPress={onConfirm} />
        <Button label={dismissLabel} variant="ghost" disabled={busy} onPress={onDismiss} />
      </View>
    </View>
  );
}
