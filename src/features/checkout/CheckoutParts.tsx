import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

import type { PaymentInfo } from '@/features/payment/paymentApi';
import { formatArs } from '@/features/pricing/pricingLogic';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';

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

/** Only a warning: the transfer data itself is shown on the next screen, after confirming. */
export function MissingPaymentNotice({ info, blocked }: PaymentDataProps) {
  if (info) return null;
  return (
    <Card>
      <Text className="font-body text-body text-ink">
        El comercio todavía no cargó cómo cobrar. Escribile para coordinar el pago: por ahora no se
        puede confirmar {blocked}.
      </Text>
    </Card>
  );
}

/** Wraps the view's content and its fixed bottom bar; lets the page put the bar in its Screen. */
export type CheckoutFrame = (parts: { children: ReactNode; footer: ReactNode }) => ReactNode;

/** Without a Screen around it (tests), the bar simply follows the content. */
export const inlineFrame: CheckoutFrame = ({ children, footer }) => (
  <>
    {children}
    {footer}
  </>
);

type BarProps = {
  /** Total to pay; null while nothing is chosen. */
  total: number | null;
  /** Said instead of the total when nothing is chosen yet. */
  emptyText: string;
  label: string;
  loading: boolean;
  disabled: boolean;
  onPress: () => void;
  children?: ReactNode;
};

/** Total and main button, always in view; the total follows what is chosen above. */
export function CheckoutBar({
  total,
  emptyText,
  label,
  loading,
  disabled,
  onPress,
  children,
}: BarProps) {
  return (
    <View className="gap-2">
      <View className="flex-row flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <Text
          accessibilityLabel={total === null ? emptyText : `Total a pagar: ${formatArs(total)}`}
          accessibilityLiveRegion="polite"
          className="shrink font-heading text-title text-ink"
        >
          {total === null ? emptyText : `Total: ${formatArs(total)}`}
        </Text>
        <Button label={label} loading={loading} disabled={disabled} onPress={onPress} />
      </View>
      {children}
    </View>
  );
}
