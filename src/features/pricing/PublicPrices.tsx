import { Text, View } from 'react-native';

import { Card } from '@/ui/Card';

import type { PriceOption } from './pricingApi';
import { formatArs, packSummary } from './pricingLogic';

/** "Precios" on the shop's public page: the single class and each pack with its per-class price. */
export function PublicPrices({ prices }: { prices: PriceOption[] }) {
  if (prices.length === 0) return null;
  const single = prices.find((p) => p.kind === 'single') ?? null;
  const packs = prices.filter((p) => p.kind === 'pack');

  return (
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
      {packs.map((pack) => (
        <PriceLine
          key={pack.id}
          title={`Pack de ${pack.quantity} clases`}
          amount={formatArs(pack.priceArs)}
          detail={`${packSummary(single?.priceArs ?? null, pack.priceArs, pack.quantity)} · vence a los ${pack.validityDays} días`}
        />
      ))}
    </Card>
  );
}

function PriceLine({ title, amount, detail }: { title: string; amount: string; detail: string }) {
  return (
    <View
      accessible
      accessibilityLabel={`${title}: ${amount}. ${detail}`}
      className="gap-1 self-stretch"
    >
      <View className="flex-row flex-wrap items-baseline justify-between gap-2">
        <Text className="font-bodyBold text-lead text-ink">{title}</Text>
        <Text className="font-heading text-title text-ink">{amount}</Text>
      </View>
      <Text className="font-body text-caption text-inkSoft">{detail}</Text>
    </View>
  );
}
