import { Text, View } from 'react-native';

import type { Word } from '@/features/vocabulary/vocabulary';
import { Button } from '@/ui/Button';

import { buildPriceComparison, type ComparisonRow } from './priceComparison';
import type { PriceOption } from './pricingApi';
import { formatArs } from './pricingLogic';

type Props = {
  prices: PriceOption[];
  word: Word;
  /** Starts buying that option; null when the person can't buy here (signed out, teacher…). */
  onBuy: ((optionId: string) => void) | null;
};

/** The short facts of a row: when it expires, what it saves, its conditions. */
export function rowFacts(row: ComparisonRow): string[] {
  const facts = [
    row.validityDays === null ? null : `vence a los ${row.validityDays} días`,
    row.savingsPercent === null ? null : `ahorrás ${row.savingsPercent} %`,
    row.conditions ? `Condiciones: ${row.conditions}` : null,
  ];
  return facts.filter((fact): fact is string => fact !== null);
}

/** "Precios": every option as a compact fixed row, each with its own "Comprar" when buying is possible. */
export function PricesSection({ prices, word, onBuy }: Props) {
  const { regular, specials } = buildPriceComparison(prices, word);
  const renderRow = (row: ComparisonRow) => (
    <View
      key={row.id}
      className="flex-row items-center gap-2 self-stretch border-t-2 border-hairline pt-3"
    >
      <View className="shrink grow gap-1">
        <Text className="font-bodyBold text-body text-ink">
          {row.title} · {formatArs(row.totalArs)}
        </Text>
        <Text className="font-body text-caption text-inkSoft">{row.classesText}</Text>
        {rowFacts(row).map((fact) => (
          <Text key={fact} className="font-body text-caption text-inkSoft">
            {fact}
          </Text>
        ))}
      </View>
      {onBuy ? (
        <Button
          label="Comprar"
          accessibilityLabel={`Comprar ${row.title}`}
          variant="secondary"
          onPress={() => onBuy(row.id)}
        />
      ) : null}
    </View>
  );
  return (
    <View className="gap-3">
      <Text accessibilityRole="header" className="font-heading text-title text-ink">
        Precios
      </Text>
      {regular.map(renderRow)}
      {specials.length > 0 ? (
        <>
          <Text accessibilityRole="header" className="font-bodyBold text-lead text-ink">
            Packs especiales
          </Text>
          {specials.map(renderRow)}
        </>
      ) : null}
    </View>
  );
}
