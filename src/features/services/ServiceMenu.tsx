import { Text } from 'react-native';

import { PanelModal } from '@/features/schedule/PanelModal';
import { MenuRow } from '@/ui/MenuRow';

import type { Service } from './servicesApi';

export type ServiceActions = {
  onDetails: () => void;
  onEdit: () => void;
  onToggleActive: () => void;
  onDelete: () => void;
};

type ServiceMenuProps = ServiceActions & { service: Service; onClose: () => void };

/** The "⋮" menu of a service. Every option's accessible name says which service it acts on. */
export function ServiceMenu({
  service,
  onClose,
  onDetails,
  onEdit,
  onToggleActive,
  onDelete,
}: ServiceMenuProps) {
  const choose = (action: () => void) => () => {
    onClose();
    action();
  };
  return (
    <PanelModal onClose={onClose}>
      <Text accessibilityRole="header" className="font-bodyBold text-lead text-ink">
        {service.name}
      </Text>
      <MenuRow
        icon="information-circle-outline"
        label="Más detalles"
        accessibilityLabel={`Más detalles de ${service.name}`}
        onPress={choose(onDetails)}
      />
      <MenuRow
        icon="pencil"
        label="Editar servicio"
        accessibilityLabel={`Editar ${service.name}`}
        onPress={choose(onEdit)}
      />
      <MenuRow
        icon={service.active ? 'eye-off-outline' : 'eye-outline'}
        label={service.active ? 'Desactivar servicio' : 'Activar servicio'}
        accessibilityLabel={`${service.active ? 'Desactivar' : 'Activar'} ${service.name}`}
        onPress={choose(onToggleActive)}
      />
      <MenuRow
        icon="trash-outline"
        label="Borrar servicio"
        accessibilityLabel={`Borrar ${service.name}`}
        onPress={choose(onDelete)}
      />
    </PanelModal>
  );
}
