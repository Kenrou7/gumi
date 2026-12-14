import { Text, View } from 'react-native';

import { Button } from '@/ui/Button';
import { IconButton } from '@/ui/IconButton';

import type { PriceOption } from './pricingApi';
import { formatArs, packSummary, peopleLabel } from './pricingLogic';

type PackRowProps = {
  pack: PriceOption;
  singlePrice: number | null;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onEdit: () => void;
  onToggleActive: () => void;
  onMove: (step: -1 | 1) => void;
};

/** One pack in the teacher's list, with its edit / activate / reorder actions. */
export function PackRow({
  pack,
  singlePrice,
  canMoveUp,
  canMoveDown,
  onEdit,
  onToggleActive,
  onMove,
}: PackRowProps) {
  const title = `${pack.name} · ${pack.quantity} clases · ${formatArs(pack.priceArs)}`;
  // Button labels carry the pack's name so every button in the list has a distinct accessible name.
  const of = pack.name;
  return (
    <View className="gap-2 self-stretch border-t-2 border-hairline pt-4">
      <Text accessibilityLabel={title} className="font-bodyBold text-body text-ink">
        {title}
      </Text>
      <Text className="font-body text-caption text-inkSoft">
        {packSummary(singlePrice, pack.priceArs, pack.quantity)} · vence a los {pack.validityDays}{' '}
        días
      </Text>
      {peopleLabel(pack.peoplePerClass) ? (
        <Text className="font-body text-caption text-ink">
          Pack especial · {peopleLabel(pack.peoplePerClass)}
        </Text>
      ) : null}
      {pack.conditions ? (
        <Text className="font-body text-caption text-ink">
          Pack especial · Condiciones: {pack.conditions}
        </Text>
      ) : null}
      <Text className="font-bodyStrong text-caption text-ink">
        {pack.active ? 'Visible para tus alumnos' : 'Desactivado: tus alumnos no lo ven'}
      </Text>
      <View className="flex-row flex-wrap gap-2">
        <IconButton icon="pencil" label={`Editar ${of}`} onPress={onEdit} />
        <Button
          label={`${pack.active ? 'Desactivar' : 'Activar'} ${of}`}
          variant="secondary"
          onPress={onToggleActive}
        />
        <Button
          label={`Subir ${of}`}
          variant="ghost"
          disabled={!canMoveUp}
          onPress={() => onMove(-1)}
        />
        <Button
          label={`Bajar ${of}`}
          variant="ghost"
          disabled={!canMoveDown}
          onPress={() => onMove(1)}
        />
      </View>
    </View>
  );
}
