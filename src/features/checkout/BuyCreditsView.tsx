import { useState } from 'react';
import { Text, View } from 'react-native';

import type { PaymentInfo } from '@/features/payment/paymentApi';
import { formatArs } from '@/features/pricing/pricingLogic';
import type { Word } from '@/features/vocabulary/vocabulary';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { ScreenHeader } from '@/ui/ScreenHeader';

import { PaymentDataCard, PlanChoice } from './CheckoutParts';
import {
  describeOption,
  purchasableOptions,
  purchaseChoiceText,
  type PricedOption,
} from './checkoutLogic';

type Props = {
  credits: number;
  options: PricedOption[];
  /** Where to transfer; null when the teacher has not set it up yet. */
  paymentInfo: PaymentInfo | null;
  /** What the shop sells ("clases", "sesiones"…). */
  word: Word;
  busy: boolean;
  onConfirm: (option: PricedOption) => void;
  onBack: () => void;
  /** The option already chosen in the price list; otherwise the person picks one by hand. */
  initialId?: string | null;
};

/** Buying credits without booking: pick a pack or a single class, see the total, then pay. */
export function BuyCreditsView({
  credits,
  options,
  paymentInfo,
  word,
  busy,
  onConfirm,
  onBack,
  initialId = null,
}: Props) {
  const { common, specials } = purchasableOptions(options);
  const [pickedId, setPickedId] = useState<string | null>(initialId);
  const picked = [...common, ...specials].find((o) => o.id === pickedId) ?? null;
  const canConfirm = picked !== null && paymentInfo !== null;

  return (
    <>
      <ScreenHeader
        title="Comprar créditos"
        subtitle={`Ahora tenés ${credits} ${credits === 1 ? 'crédito' : 'créditos'}. Lo que compres se suma.`}
      />
      <Card>
        <Text accessibilityRole="header" className="font-heading text-title text-ink">
          ¿Qué querés comprar?
        </Text>
        <View accessibilityRole="radiogroup" className="gap-3">
          {common.map((option) => (
            <PlanChoice
              key={option.id}
              title={describeOption(option, word)}
              {...purchaseChoiceText(option, options, word)}
              selected={pickedId === option.id}
              onPress={() => setPickedId(option.id)}
            />
          ))}
        </View>
        {specials.length > 0 ? (
          <View accessibilityRole="radiogroup" className="gap-3">
            <Text accessibilityRole="header" className="font-bodyBold text-lead text-ink">
              Packs especiales
            </Text>
            {specials.map((option) => (
              <PlanChoice
                key={option.id}
                title={describeOption(option, word)}
                {...purchaseChoiceText(option, options, word)}
                selected={pickedId === option.id}
                onPress={() => setPickedId(option.id)}
              />
            ))}
          </View>
        ) : null}
      </Card>
      <PaymentDataCard info={paymentInfo} blocked="la compra" />
      <Card tone="highlight">
        <Text
          accessibilityLabel={`Total a pagar: ${formatArs(picked?.priceArs ?? 0)}`}
          className="font-heading text-headline text-ink"
        >
          Total: {formatArs(picked?.priceArs ?? 0)}
        </Text>
        <Text className="font-body text-caption text-inkSoft">
          Los créditos se suman cuando el comercio confirme la transferencia.
        </Text>
        <Button
          label="Confirmar y ver cómo pagar"
          loading={busy}
          disabled={!canConfirm}
          onPress={() => picked && onConfirm(picked)}
        />
        <Button label="Volver" variant="ghost" disabled={busy} onPress={onBack} />
      </Card>
    </>
  );
}
