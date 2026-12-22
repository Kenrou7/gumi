import { Text, View } from 'react-native';

import { IconButton } from '@/ui/IconButton';

import type { PriceOption } from './pricingApi';
import { formatArs, peopleLabel } from './pricingLogic';

type PackRowProps = {
  pack: PriceOption;
  /** "Ordenar" mode: the row shows move arrows instead of the "⋮" menu. */
  ordering: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onOpenMenu: () => void;
  onMove: (step: -1 | 1) => void;
};

/** One compact line per pack: name, classes, price (and people per class). Actions live in "⋮". */
export function PackRow({
  pack,
  ordering,
  canMoveUp,
  canMoveDown,
  onOpenMenu,
  onMove,
}: PackRowProps) {
  const people = peopleLabel(pack.peoplePerClass);
  const summary = [`${pack.quantity} clases`, formatArs(pack.priceArs), people]
    .filter(Boolean)
    .join(' · ');
  return (
    <View className="flex-row items-center gap-2 self-stretch border-t-2 border-hairline pt-3">
      <View className="shrink grow gap-1">
        <Text className="font-bodyBold text-body text-ink">{pack.name}</Text>
        <Text className="font-body text-caption text-inkSoft">{summary}</Text>
        {pack.active ? null : (
          <Text className="font-bodyStrong text-caption text-ink">Desactivado</Text>
        )}
      </View>
      {ordering ? (
        <View className="flex-row">
          {/* Only the moves that exist are shown: a hidden arrow reads clearer than a disabled one. */}
          {canMoveUp ? (
            <IconButton
              icon="arrow-up"
              label={`Mover ${pack.name} más arriba`}
              onPress={() => onMove(-1)}
            />
          ) : null}
          {canMoveDown ? (
            <IconButton
              icon="arrow-down"
              label={`Mover ${pack.name} más abajo`}
              onPress={() => onMove(1)}
            />
          ) : null}
        </View>
      ) : (
        <IconButton
          icon="ellipsis-vertical"
          label={`Más opciones de ${pack.name}`}
          onPress={onOpenMenu}
        />
      )}
    </View>
  );
}
