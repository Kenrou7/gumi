import { Pressable, Text, View } from 'react-native';

import type { PaymentInfo } from '@/features/payment/paymentApi';
import { Card } from '@/ui/Card';

import { CopyableAlias } from './CopyableAlias';

type ChoiceProps = {
  title: string;
  detail: string;
  /** Extra lines under the detail (per-class price and saving, conditions). */
  notes?: string[];
  selected: boolean;
  onPress: () => void;
};

/** One purchase option, single-select: the state is text and a radio mark, never color alone. */
export function PlanChoice({ title, detail, notes = [], selected, onPress }: ChoiceProps) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={[title, detail, ...notes].join('. ')}
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      className={`min-h-touch flex-row items-center gap-3 rounded-card border-2 p-4 ${
        selected ? 'border-raspberry bg-raspberrySoft' : 'border-hairline bg-surface'
      }`}
    >
      <Text className="font-bodyBold text-lead text-raspberry">{selected ? '●' : '○'}</Text>
      <View className="flex-1 gap-1">
        <Text className="font-bodyBold text-body text-ink">{title}</Text>
        <Text className="font-body text-caption text-inkSoft">{detail}</Text>
        {notes.map((note) => (
          <Text key={note} className="font-bodyStrong text-caption text-ink">
            {note}
          </Text>
        ))}
      </View>
    </Pressable>
  );
}

type PaymentDataProps = {
  info: PaymentInfo | null;
  /** What the missing-data notice says is blocked ("la reserva", "la compra"). */
  blocked: string;
};

/** Where to transfer, or a clear notice when the teacher has not loaded it. */
export function PaymentDataCard({ info, blocked }: PaymentDataProps) {
  return (
    <Card>
      <Text accessibilityRole="header" className="font-heading text-title text-ink">
        Datos de pago
      </Text>
      {info ? (
        <>
          <View className="gap-1">
            <Text className="font-body text-caption text-inkSoft">Alias / CBU</Text>
            <CopyableAlias value={info.paymentKey} />
          </View>
          <View className="gap-1">
            <Text className="font-body text-caption text-inkSoft">Titular</Text>
            <Text selectable className="font-body text-body text-ink">
              {info.holderName}
            </Text>
          </View>
          {info.instructions !== '' ? (
            <Text className="font-body text-body text-ink">{info.instructions}</Text>
          ) : null}
          <Text className="font-body text-caption text-inkSoft">
            Transferís después de confirmar y mandás el comprobante al comercio.
          </Text>
        </>
      ) : (
        <Text className="font-body text-body text-ink">
          El comercio todavía no cargó cómo cobrar. Escribile para coordinar el pago: por ahora no
          se puede confirmar {blocked}.
        </Text>
      )}
    </Card>
  );
}
