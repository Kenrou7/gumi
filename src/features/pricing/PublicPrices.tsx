import { Text, View } from 'react-native';

import { Card } from '@/ui/Card';

import type { PriceOption } from './pricingApi';
import { formatArs, packSummary, peopleLabel } from './pricingLogic';

/** "Precios" on the shop's public page: the single class and each common pack, then the special packs apart. */
export function PublicPrices({ prices }: { prices: PriceOption[] }) {
  if (prices.length === 0) return null;
  const single = prices.find((p) => p.kind === 'single') ?? null;
  const packs = prices.filter((p) => p.kind === 'pack' && !p.isSpecial);
  const specials = prices.filter((p) => p.kind === 'pack' && p.isSpecial);
  const packLine = (pack: PriceOption) => (
    <PriceLine
      key={pack.id}
      title={[`${pack.name} · ${pack.quantity} clases`, peopleLabel(pack.peoplePerClass)]
        .filter((part) => part !== null)
        .join(' · ')}
      amount={formatArs(pack.priceArs)}
      detail={`${packSummary(single?.priceArs ?? null, pack.priceArs, pack.quantity)} · vence a los ${pack.validityDays} días`}
      conditions={pack.conditions}
    />
  );

  return (
    <>
      {single || packs.length > 0 ? (
        <Card>
          <Text accessibilityRole="header" className="font-heading text-title text-ink">
            Precios
          </Text>
          {single ? (
            <PriceLine
              title="Clase suelta"
              amount={formatArs(single.priceArs)}
              detail="Una clase, sin vencimiento."
            />
          ) : null}
          {packs.map(packLine)}
        </Card>
      ) : null}
      {specials.length > 0 ? (
        <Card>
          <Text accessibilityRole="header" className="font-heading text-title text-ink">
            Packs especiales
          </Text>
          {specials.map(packLine)}
        </Card>
      ) : null}
    </>
  );
}

type PriceLineProps = {
  title: string;
  amount: string;
  detail: string;
  conditions?: string | null;
};

function PriceLine({ title, amount, detail, conditions }: PriceLineProps) {
  const conditionsText = conditions ? `Condiciones: ${conditions}` : null;
  return (
    <View
      accessible
      accessibilityLabel={`${title}: ${amount}. ${detail}${conditionsText ? `. ${conditionsText}` : ''}`}
      className="gap-1 self-stretch"
    >
      <View className="flex-row flex-wrap items-baseline justify-between gap-2">
        <Text className="font-bodyBold text-lead text-ink">{title}</Text>
        <Text className="font-heading text-title text-ink">{amount}</Text>
      </View>
      <Text className="font-body text-caption text-inkSoft">{detail}</Text>
      {conditionsText ? (
        <Text className="font-bodyStrong text-caption text-ink">{conditionsText}</Text>
      ) : null}
    </View>
  );
}
