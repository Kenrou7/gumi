import Ionicons from '@expo/vector-icons/Ionicons';
import { Text, View } from 'react-native';

import { useColors } from '@/design/ThemeProvider';
import type { Word } from '@/features/vocabulary/vocabulary';
import { Button } from '@/ui/Button';

import type { OpenPaymentRequest } from './checkoutApi';
import { pendingPaymentHint, pendingPaymentTitle } from './checkoutLogic';

type Props = { request: OpenPaymentRequest; word: Word; onShowDetail: () => void };

/** Small strip above the schedule: a payment is waiting. The details live behind "Ver detalle". */
export function PendingPaymentNotice({ request, word, onShowDetail }: Props) {
  const colors = useColors();
  return (
    <View className="flex-row flex-wrap items-center gap-3 self-stretch rounded-card border-2 border-raspberry bg-surface p-3">
      <Ionicons name="time-outline" size={24} color={colors.raspberry} accessible={false} />
      <View className="flex-1 gap-1" style={{ minWidth: 160 }}>
        <Text className="font-bodyBold text-body text-ink">
          {pendingPaymentTitle({ ...request, word })}
        </Text>
        <Text className="font-body text-caption text-inkSoft">{pendingPaymentHint(request)}</Text>
      </View>
      <Button label="Ver detalle" variant="secondary" onPress={onShowDetail} />
    </View>
  );
}
