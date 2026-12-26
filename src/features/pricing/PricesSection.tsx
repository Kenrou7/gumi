import { useState } from 'react';
import { Text, View } from 'react-native';

import { PanelModal } from '@/features/schedule/PanelModal';
import type { Word } from '@/features/vocabulary/vocabulary';
import { Button } from '@/ui/Button';
import { IconButton } from '@/ui/IconButton';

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

/** "Precios": every option as a compact fixed row; "⋮" opens its details and the way to buy it. */
export function PricesSection({ prices, word, onBuy }: Props) {
  const [openId, setOpenId] = useState<string | null>(null);
  const { regular, specials } = buildPriceComparison(prices, word);
  const open = [...regular, ...specials].find((row) => row.id === openId) ?? null;
  const renderRow = (row: ComparisonRow) => (
    <View
      key={row.id}
      className="flex-row items-center gap-2 self-stretch border-t-2 border-hairline pt-3"
    >
      <View className="shrink grow gap-1">
        <Text className="font-bodyBold text-body text-ink">
          {row.title} · {formatArs(row.totalArs)}
        </Text>
        {rowFacts(row).map((fact) => (
          <Text key={fact} className="font-body text-caption text-inkSoft">
            {fact}
          </Text>
        ))}
      </View>
      <IconButton
        icon="ellipsis-vertical"
        label={`Más opciones de ${row.title}`}
        onPress={() => setOpenId(row.id)}
      />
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
      {open ? (
        <PanelModal onClose={() => setOpenId(null)}>
          <View className="flex-row items-center justify-between gap-2">
            <Text accessibilityRole="header" className="shrink font-bodyBold text-lead text-ink">
              {open.title}
            </Text>
            <IconButton icon="close" label="Cerrar" onPress={() => setOpenId(null)} />
          </View>
          <Text className="font-heading text-title text-ink">{formatArs(open.totalArs)}</Text>
          <Text className="font-body text-body text-ink">{open.classesText}</Text>
          <Text className="font-bodyStrong text-body text-ink">{open.valueText}</Text>
          {rowFacts(open).map((fact) => (
            <Text key={fact} className="font-body text-caption text-inkSoft">
              {fact}
            </Text>
          ))}
          {onBuy ? (
            <Button
              label="Comprar"
              onPress={() => {
                setOpenId(null);
                onBuy(open.id);
              }}
            />
          ) : null}
        </PanelModal>
      ) : null}
    </View>
  );
}
