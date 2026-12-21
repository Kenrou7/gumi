import { Text } from 'react-native';

import { PanelModal } from '@/features/schedule/PanelModal';
import { MenuRow } from '@/ui/MenuRow';

import type { PriceOption } from './pricingApi';

export type PackActions = {
  onDetails: () => void;
  onEdit: () => void;
  onToggleActive: () => void;
  /** Null when the pack was sold: it can only be deactivated. */
  onDelete: (() => void) | null;
};

type PackMenuProps = PackActions & { pack: PriceOption; onClose: () => void };

/** The "⋮" menu of a pack. Every option's accessible name says which pack it acts on. */
export function PackMenu({
  pack,
  onClose,
  onDetails,
  onEdit,
  onToggleActive,
  onDelete,
}: PackMenuProps) {
  const choose = (action: () => void) => () => {
    onClose();
    action();
  };
  const toggle = pack.active ? 'Desactivar pack' : 'Activar pack';
  return (
    <PanelModal onClose={onClose}>
      <Text accessibilityRole="header" className="font-bodyBold text-lead text-ink">
        {pack.name}
      </Text>
      <MenuRow
        icon="information-circle-outline"
        label="Más detalles"
        accessibilityLabel={`Más detalles de ${pack.name}`}
        onPress={choose(onDetails)}
      />
      <MenuRow
        icon="pencil"
        label="Editar pack"
        accessibilityLabel={`Editar ${pack.name}`}
        onPress={choose(onEdit)}
      />
      <MenuRow
        icon={pack.active ? 'eye-off-outline' : 'eye-outline'}
        label={toggle}
        accessibilityLabel={`${pack.active ? 'Desactivar' : 'Activar'} ${pack.name}`}
        onPress={choose(onToggleActive)}
      />
      {onDelete ? (
        <MenuRow
          icon="trash-outline"
          label="Borrar pack"
          accessibilityLabel={`Borrar ${pack.name}`}
          onPress={choose(onDelete)}
        />
      ) : null}
    </PanelModal>
  );
}
