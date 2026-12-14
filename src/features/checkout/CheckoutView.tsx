import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { formatArs } from '@/features/pricing/pricingLogic';
import { formatSessionStart } from '@/features/schedule/scheduleLogic';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { ScreenHeader } from '@/ui/ScreenHeader';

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
  busy: boolean;
  onConfirm: (plan: PurchasePlan | null) => void;
  onBack: () => void;
};

type ChoiceProps = { title: string; detail: string; selected: boolean; onPress: () => void };

/** One purchase option, single-select: the state is text and a radio mark, never color alone. */
function PlanChoice({ title, detail, selected, onPress }: ChoiceProps) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={`${title}. ${detail}`}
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
      </View>
    </Pressable>
  );
}

/** The booking summary: classes picked, credits used, what to buy (cheapest first) and the total. */
export function CheckoutView({ classes, credits, options, busy, onConfirm, onBack }: Props) {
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
  const canConfirm = !needsPayment || plan !== null;

  return (
    <>
      <ScreenHeader
        title="Tu reserva"
        subtitle={`${classes.length} ${classes.length === 1 ? 'clase' : 'clases'}`}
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
              ? `Te faltan ${checkout.toBuy} ${checkout.toBuy === 1 ? 'clase' : 'clases'} por pagar.`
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
                title={describePlanLines(recommended.lines)}
                detail={`${formatArs(recommended.total)} · la opción más barata`}
                selected={!special && !upgradeSelected}
                onPress={pickRecommended}
              />
              {upgrade ? (
                <PlanChoice
                  title={describePlanLines(upgrade.plan.lines)}
                  detail={`${formatArs(upgrade.plan.total)} · ${upgradeLabel(upgrade)}`}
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
              Tu profe todavía no cargó precios. Escribile para coordinar el pago.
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
                  title={describePlanLines(choice.lines)}
                  detail={`${formatArs(choice.total)} · ${specialDetail(option)}`}
                  selected={special?.option.id === option.id}
                  onPress={() => setPickedSpecialId(option.id)}
                />
              ))}
            </View>
          ) : null}
          {plan && plan.credits > checkout.toBuy ? (
            <Text className="font-body text-caption text-inkSoft">
              Las {plan.credits - checkout.toBuy}{' '}
              {plan.credits - checkout.toBuy === 1 ? 'clase' : 'clases'} que sobran quedan como
              créditos para tus próximas reservas.
            </Text>
          ) : null}
        </Card>
      ) : null}
      <Card tone="highlight">
        <Text
          accessibilityLabel={`Total a pagar: ${formatArs(plan?.total ?? 0)}`}
          className="font-heading text-headline text-ink"
        >
          Total: {formatArs(plan?.total ?? 0)}
        </Text>
        {needsPayment ? (
          <Text className="font-body text-caption text-inkSoft">
            Tu lugar queda guardado hasta que tu profe confirme la transferencia. Si no se resuelve,
            se libera 2 h antes de la clase.
          </Text>
        ) : null}
        <Button
          label={needsPayment ? 'Confirmar y ver cómo pagar' : 'Confirmar reserva'}
          loading={busy}
          disabled={!canConfirm}
          onPress={() => onConfirm(needsPayment ? plan : null)}
        />
        <Button label="Volver a las clases" variant="ghost" disabled={busy} onPress={onBack} />
      </Card>
    </>
  );
}
