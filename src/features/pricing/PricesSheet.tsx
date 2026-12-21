import { Text, View } from 'react-native';

import { PanelModal } from '@/features/schedule/PanelModal';
import { Button } from '@/ui/Button';

import { buildPriceComparison, type ComparisonRow } from './priceComparison';
import type { PriceOption } from './pricingApi';
import { formatArs, peopleLabel, perClassLabel } from './pricingLogic';

type Props = { prices: PriceOption[]; onClose: () => void };

/** "Ver precios": every option stacked (total, per class, saving), special packs apart. */
export function PricesSheet({ prices, onClose }: Props) {
  const { regular, specials } = buildPriceComparison(prices);
  return (
    <PanelModal onClose={onClose}>
      <Text accessibilityRole="header" className="font-heading text-title text-ink">
        Precios
      </Text>
      {regular.map((row) => (
        <ComparisonItem key={row.id} row={row} />
      ))}
      {specials.length > 0 ? (
        <>
          <Text accessibilityRole="header" className="font-bodyBold text-lead text-ink">
            Packs especiales
          </Text>
          {specials.map((row) => (
            <ComparisonItem key={row.id} row={row} />
          ))}
        </>
      ) : null}
      <Button label="Cerrar" variant="secondary" onPress={onClose} />
    </PanelModal>
  );
}

function detailLine(row: ComparisonRow): string {
  const parts = [
    row.quantity > 1 ? `${row.quantity} clases` : 'Una clase',
    peopleLabel(row.peoplePerClass),
    row.validityDays === null ? 'sin vencimiento' : `vence a los ${row.validityDays} días`,
  ];
  return parts.filter((part) => part !== null).join(' · ');
}

function ComparisonItem({ row }: { row: ComparisonRow }) {
  const perClass = `${formatArs(row.perClassArs)} ${perClassLabel(row.peoplePerClass)}`;
  const saving = row.savingsPercent === null ? null : `ahorrás ${row.savingsPercent} %`;
  const conditions = row.conditions ? `Condiciones: ${row.conditions}` : null;
  const detail = detailLine(row);
  const label = [`${row.title}: ${formatArs(row.totalArs)}`, perClass, saving, detail, conditions]
    .filter((part) => part !== null)
    .join('. ');
  return (
    <View accessible accessibilityLabel={label} className="gap-1 self-stretch">
      <View className="flex-row flex-wrap items-baseline justify-between gap-2">
        <Text className="font-bodyBold text-lead text-ink">{row.title}</Text>
        <Text className="font-heading text-title text-ink">{formatArs(row.totalArs)}</Text>
      </View>
      <Text className="font-bodyStrong text-body text-ink">
        {[perClass, saving].filter((part) => part !== null).join(' · ')}
      </Text>
      <Text className="font-body text-caption text-inkSoft">{detail}</Text>
      {conditions ? (
        <Text className="font-bodyStrong text-caption text-ink">{conditions}</Text>
      ) : null}
    </View>
  );
}
