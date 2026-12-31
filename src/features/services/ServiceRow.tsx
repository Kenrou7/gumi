import { Text, View } from 'react-native';

import { formatArs } from '@/features/pricing/pricingLogic';
import { IconButton } from '@/ui/IconButton';

import { formatDuration } from './serviceLogic';
import type { Service } from './servicesApi';

type ServiceRowProps = { service: Service; onOpenMenu: () => void };

/** One compact line per service: name, duration and price. Actions live in "⋮". */
export function ServiceRow({ service, onOpenMenu }: ServiceRowProps) {
  const summary = `${formatDuration(service.durationMinutes)} · ${formatArs(service.priceArs)}`;
  return (
    <View className="flex-row items-center gap-2 self-stretch border-t-2 border-hairline pt-3">
      <View className="shrink grow gap-1">
        <Text className="font-bodyBold text-body text-ink">{service.name}</Text>
        <Text className="font-body text-caption text-inkSoft">{summary}</Text>
        {service.active ? null : (
          <Text className="font-bodyStrong text-caption text-ink">Desactivado</Text>
        )}
      </View>
      <IconButton
        icon="ellipsis-vertical"
        label={`Más opciones de ${service.name}`}
        onPress={onOpenMenu}
      />
    </View>
  );
}
