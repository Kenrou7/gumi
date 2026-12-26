import { useState } from 'react';
import { Text, View } from 'react-native';

import type { PaymentInfo } from '@/features/payment/paymentApi';
import { formatArs } from '@/features/pricing/pricingLogic';
import { DataSharingNotice } from '@/features/publicBusiness/DataSharingNotice';
import { phrase, wordFor, type Word } from '@/features/vocabulary/vocabulary';
import { formatSessionStart } from '@/features/schedule/scheduleLogic';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { ScreenHeader } from '@/ui/ScreenHeader';

import { PaymentDataCard, PlanChoice } from './CheckoutParts';
import {
  computeCheckout,
  describePlanLines,
  specialDetail,
  upgradeLabel,
  type ClassRef,
  type PricedOption,
  type PurchasePlan,
} from './checkoutLogic';

type Props = {
  classes: ClassRef[];
  credits: number;
  options: PricedOption[];
  /** Where to transfer; null when the teacher has not set it up yet. */
  paymentInfo: PaymentInfo | null;
  /** What the shop sells ("clases", "sesiones"…). */
  word: Word;
  busy: boolean;
  onConfirm: (plan: PurchasePlan | null) => void;
  onBack: () => void;
  /** Opens the shop's price comparison, to understand the suggested pack. */
  onShowPrices?: () => void;
};

/** The booking summary: classes picked, credits used, what to buy (cheapest first) and the total. */
export function CheckoutView({
  classes,
  credits,
  options,
  paymentInfo,
  word,
  busy,
  onConfirm,
  onBack,
  onShowPrices,
}: Props) {
  const checkout = computeCheckout({ classCount: classes.length, credits, options });
  const { recommended, upgrade, specials } = checkout;
  // "recommended" until the student picks the bigger pack or a special pack by hand.
  const [pickedUpgrade, setPickedUpgrade] = useState(false);
  const [pickedSpecialId, setPickedSpecialId] = useState<string | null>(null);
  const special = specials.find((s) => s.option.id === pickedSpecialId) ?? null;
  const upgradeSelected = pickedUpgrade && upgrade !== null && !special;
  const plan = special?.plan ?? (upgradeSelected ? upgrade.plan : recommended);
  const pickRecommended = () => {
    setPickedUpgrade(false);
    setPickedSpecialId(null);
  };
  const needsPayment = checkout.toBuy > 0;
  // Without the teacher's payment data the request can't be made (the database refuses it too).
  const canConfirm = !needsPayment || (plan !== null && paymentInfo !== null);

  return (
    <>
      <ScreenHeader
        title="Tu reserva"
        subtitle={`${classes.length} ${wordFor(word, classes.length)}`}
      />
      <Card>
        {classes.map((c) => (
          <Text key={`${c.title}-${c.startsAt}`} className="font-body text-body text-ink">
            {c.title} · {formatSessionStart(c.startsAt)}
          </Text>
        ))}
      </Card>
      {checkout.creditsUsed > 0 ? (
        <Card>
          <Text className="font-bodyBold text-body text-ink">
            Usás {checkout.creditsUsed} {checkout.creditsUsed === 1 ? 'crédito' : 'créditos'} que ya
            tenés
          </Text>
          <Text className="font-body text-caption text-inkSoft">
            {needsPayment
              ? `Te faltan ${checkout.toBuy} ${wordFor(word, checkout.toBuy)} por pagar.`
              : 'No tenés que pagar nada.'}
          </Text>
        </Card>
      ) : null}
      {needsPayment ? (
        <Card>
          <Text accessibilityRole="header" className="font-heading text-title text-ink">
            Cómo pagar
          </Text>
          {onShowPrices ? (
            <Button label="Ver precios" variant="secondary" onPress={onShowPrices} />
          ) : null}
          {recommended ? (
            <View accessibilityRole="radiogroup" className="gap-3">
              <PlanChoice
                title={describePlanLines(recommended.lines, word)}
                detail={`${formatArs(recommended.total)} · la opción más barata`}
                selected={!special && !upgradeSelected}
                onPress={pickRecommended}
              />
              {upgrade ? (
                <PlanChoice
                  title={describePlanLines(upgrade.plan.lines, word)}
                  detail={`${formatArs(upgrade.plan.total)} · ${upgradeLabel(upgrade, word)}`}
                  selected={upgradeSelected}
                  onPress={() => {
                    setPickedSpecialId(null);
                    setPickedUpgrade(true);
                  }}
                />
              ) : null}
            </View>
          ) : specials.length === 0 ? (
            <Text className="font-body text-body text-ink">
              El comercio todavía no cargó precios. Escribile para coordinar el pago.
            </Text>
          ) : null}
          {specials.length > 0 ? (
            <View accessibilityRole="radiogroup" className="gap-3">
              <Text accessibilityRole="header" className="font-bodyBold text-lead text-ink">
                Packs especiales
              </Text>
              {specials.map(({ option, plan: choice }) => (
                <PlanChoice
                  key={option.id}
                  title={describePlanLines(choice.lines, word)}
                  detail={`${formatArs(choice.total)} · ${specialDetail(option, word)}`}
                  selected={special?.option.id === option.id}
                  onPress={() => setPickedSpecialId(option.id)}
                />
              ))}
            </View>
          ) : null}
          {plan && plan.credits > checkout.toBuy ? (
            <Text className="font-body text-caption text-inkSoft">
              Las {plan.credits - checkout.toBuy} {wordFor(word, plan.credits - checkout.toBuy)} que
              sobran quedan como créditos para tus próximas reservas.
            </Text>
          ) : null}
        </Card>
      ) : null}
      {needsPayment ? <PaymentDataCard info={paymentInfo} blocked="la reserva" /> : null}
      <Card tone="highlight">
        <Text
          accessibilityLabel={`Total a pagar: ${formatArs(plan?.total ?? 0)}`}
          className="font-heading text-headline text-ink"
        >
          Total: {formatArs(plan?.total ?? 0)}
        </Text>
        {needsPayment ? (
          <Text className="font-body text-caption text-inkSoft">
            {phrase(
              'Tu lugar queda guardado hasta que el comercio confirme la transferencia. Si no se resuelve, se libera 2 h antes de{ la/l} {word}.',
              word,
            )}
          </Text>
        ) : null}
        <DataSharingNotice />
        <Button
          label={needsPayment ? 'Confirmar y ver cómo pagar' : 'Confirmar reserva'}
          loading={busy}
          disabled={!canConfirm}
          onPress={() => onConfirm(needsPayment ? plan : null)}
        />
        <Button
          label={`Volver a ${phrase('l{a/o}', word, 2)} ${word.plural}`}
          variant="ghost"
          disabled={busy}
          onPress={onBack}
        />
      </Card>
    </>
  );
}
