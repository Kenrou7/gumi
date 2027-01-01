import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, Text, View } from 'react-native';

import { useColors } from '@/design/ThemeProvider';

import { BusinessLogo } from '@/ui/BusinessLogo';

import type { ExploreBusiness } from './exploreApi';
import { upcomingClassesLabel } from './exploreLogic';

type BusinessRowProps = {
  business: ExploreBusiness;
  /** "a 1,2 km", or null when the position or the shop's point is unknown. */
  distance: string | null;
  onOpen: () => void;
};

/** A shop in the Explorar list: its gummy initial, where it is and how busy its week looks. */
export function BusinessRow({ business, distance, onOpen }: BusinessRowProps) {
  const colors = useColors();
  const classes = upcomingClassesLabel(business.upcomingClasses);

  // No explicit label: the name comes from the row's own text (decorative icons and the initial
  // are hidden), which is what "label in name" (WCAG 2.5.3) asks for.
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityHint="Abre la página del comercio para reservar"
      onPress={onOpen}
      className="min-h-touch flex-row items-start gap-4 rounded-card px-3 py-4 active:bg-sunken"
    >
      <BusinessLogo name={business.name} slug={business.slug} path={business.logoPath} />
      <View className="min-w-0 flex-1 gap-1">
        <Text className="font-heading text-lead text-ink">{business.name}</Text>
        {business.featured ? (
          <View className="flex-row items-center gap-1 self-start rounded-pill bg-lemonSoft px-3 py-1">
            <Ionicons aria-hidden name="star" size={14} color={colors.lemon} />
            <Text className="font-bodyBold text-caption text-lemon">Destacado</Text>
          </View>
        ) : null}
        {business.address ? (
          <View className="flex-row items-center gap-1">
            <Ionicons aria-hidden name="location-outline" size={16} color={colors.inkSoft} />
            <Text className="min-w-0 shrink font-body text-small text-inkSoft">
              {business.address}
            </Text>
          </View>
        ) : null}
        {distance ? (
          <View className="flex-row items-center gap-1">
            <Ionicons aria-hidden name="navigate-outline" size={16} color={colors.inkSoft} />
            <Text className="shrink font-body text-small text-inkSoft">{distance}</Text>
          </View>
        ) : null}
        {business.description ? (
          <Text numberOfLines={2} className="font-body text-small text-ink">
            {business.description}
          </Text>
        ) : null}
        <View className="flex-row items-center gap-1">
          <Ionicons aria-hidden name="calendar-outline" size={16} color={colors.mint} />
          <Text className="font-bodyStrong text-caption text-mint">{classes}</Text>
        </View>
      </View>
      <Ionicons aria-hidden name="chevron-forward" size={20} color={colors.outline} />
    </Pressable>
  );
}
