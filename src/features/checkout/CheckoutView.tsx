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

import { bestValueChoice, samePlan } from './bestValue';
import {
  CheckoutBar,
  inlineFrame,
  MissingPaymentNotice,
  PlanChoice,
  type CheckoutFrame,
} from './CheckoutParts';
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
  /** Puts the fixed bottom bar in the page's Screen; by default it follows the content. */
  frame?: CheckoutFrame;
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
  frame = inlineFrame,
}: Props) {
  const checkout = computeCheckout({ classCount: classes.length, credits, options });
  const { recommended, upgrade, specials } = checkout;
  const bestValue = bestValueChoice(checkout.toBuy, options);
  // When the best pack is already the recommended plan, that choice carries the tag instead.
  const bestIsRecommended =
    bestValue !== null && recommended !== null && samePlan(bestValue.plan, recommended);
  const bestChoice = bestValue && !bestIsRecommended ? bestValue : null;
  const upgradeChoice =
    upgrade &&
    !(bestValue && samePlan(upgrade.plan, bestValue.plan)) &&
    !(recommended && samePlan(upgrade.plan, recommended))
      ? upgrade
      : null;
  const bestSaving =
    bestValue?.savingsPercent == null ? null : `ahorrás ${bestValue.savingsPercent} %`;
  const bestTag = [bestSaving, 'la opción que más conviene'].filter((t) => t !== null).join(' · ');
  const plans: Record<string, PurchasePlan | undefined> = {
    recommended: recommended ?? undefined,
    best: bestChoice?.plan,
    upgrade: upgradeChoice?.plan,
    ...Object.fromEntries(specials.map((s) => [`special:${s.option.id}`, s.plan])),
  };
  // Several ways to pay: nothing is chosen for the student. A single one comes chosen.
  const planKeys = Object.keys(plans).filter((key) => plans[key] !== undefined);
  const [chosenKey, setPickedKey] = useState<string | null>(null);
  const pickedKey = chosenKey ?? (planKeys.length === 1 ? (planKeys[0] ?? null) : null);
  const plan = pickedKey === null ? null : (plans[pickedKey] ?? null);
  const needsPayment = checkout.toBuy > 0;
  // Without the teacher's payment data the request can't be made (the database refuses it too).
  const canConfirm = !needsPayment || (plan !== null && paymentInfo !== null);

  return frame({
    footer: (
      <CheckoutBar
        total={needsPayment && plan === null ? null : (plan?.total ?? 0)}
        emptyText="Elegí cómo pagar"
        label={needsPayment ? 'Confirmar y ver cómo pagar' : 'Confirmar reserva'}
        loading={busy}
        disabled={!canConfirm}
        onPress={() => onConfirm(needsPayment ? plan : null)}
      >
        <DataSharingNotice />
      </CheckoutBar>
    ),
    children: (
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
              Usás {checkout.creditsUsed} {checkout.creditsUsed === 1 ? 'crédito' : 'créditos'} que
              ya tenés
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
            {recommended ? (
              <View accessibilityRole="radiogroup" className="gap-3">
                <PlanChoice
                  title={describePlanLines(recommended.lines, word)}
                  detail={`${formatArs(recommended.total)} · ${bestIsRecommended ? bestTag : 'la opción más barata'}`}
                  selected={pickedKey === 'recommended'}
                  onPress={() => setPickedKey('recommended')}
                />
                {bestChoice ? (
                  <PlanChoice
                    title={describePlanLines(bestChoice.plan.lines, word)}
                    detail={`${formatArs(bestChoice.plan.total)} · ${bestTag}`}
                    selected={pickedKey === 'best'}
                    onPress={() => setPickedKey('best')}
                  />
                ) : null}
                {upgradeChoice ? (
                  <PlanChoice
                    title={describePlanLines(upgradeChoice.plan.lines, word)}
                    detail={`${formatArs(upgradeChoice.plan.total)} · ${upgradeLabel(upgradeChoice, word)}`}
                    selected={pickedKey === 'upgrade'}
                    onPress={() => setPickedKey('upgrade')}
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
                    selected={pickedKey === `special:${option.id}`}
                    onPress={() => setPickedKey(`special:${option.id}`)}
                  />
                ))}
              </View>
            ) : null}
            {plan && plan.credits > checkout.toBuy ? (
              <Text className="font-body text-caption text-inkSoft">
                Las {plan.credits - checkout.toBuy} {wordFor(word, plan.credits - checkout.toBuy)}{' '}
                que sobran quedan como créditos para tus próximas reservas.
              </Text>
            ) : null}
          </Card>
        ) : null}
        {needsPayment ? <MissingPaymentNotice info={paymentInfo} blocked="la reserva" /> : null}
        {needsPayment ? (
          <Text className="font-body text-caption text-inkSoft">
            {phrase(
              'Tu lugar queda guardado hasta que el comercio confirme la transferencia. Si no se resuelve, se libera 2 h antes de{ la/l} {word}.',
              word,
            )}
          </Text>
        ) : null}
        <Button
          label={`Volver a ${phrase('l{a/o}', word, 2)} ${word.plural}`}
          variant="ghost"
          disabled={busy}
          onPress={onBack}
        />
      </>
    ),
  });
}
