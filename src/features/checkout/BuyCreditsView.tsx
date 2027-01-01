import { useState } from 'react';
import { Text, View } from 'react-native';

import type { PaymentInfo } from '@/features/payment/paymentApi';
import type { Word } from '@/features/vocabulary/vocabulary';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { ScreenHeader } from '@/ui/ScreenHeader';

import {
  CheckoutBar,
  inlineFrame,
  MissingPaymentNotice,
  PlanChoice,
  type CheckoutFrame,
} from './CheckoutParts';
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
  /** Puts the fixed bottom bar in the page's Screen; by default it follows the content. */
  frame?: CheckoutFrame;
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
  frame = inlineFrame,
}: Props) {
  const { common, specials } = purchasableOptions(options);
  const all = [...common, ...specials];
  // A single option comes chosen; with several, the person picks.
  const [chosenId, setPickedId] = useState<string | null>(initialId);
  const pickedId = chosenId ?? (all.length === 1 ? (all[0]?.id ?? null) : null);
  const picked = all.find((o) => o.id === pickedId) ?? null;
  const canConfirm = picked !== null && paymentInfo !== null;

  return frame({
    footer: (
      <CheckoutBar
        total={picked?.priceArs ?? null}
        emptyText="Elegí qué comprar"
        label="Confirmar y ver cómo pagar"
        loading={busy}
        disabled={!canConfirm}
        onPress={() => picked && onConfirm(picked)}
      >
        <Text className="font-body text-caption text-inkSoft">
          Los créditos se suman cuando el comercio confirme la transferencia.
        </Text>
      </CheckoutBar>
    ),
    children: (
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
        <MissingPaymentNotice info={paymentInfo} blocked="la compra" />
        <Button label="Volver" variant="ghost" disabled={busy} onPress={onBack} />
      </>
    ),
  });
}
