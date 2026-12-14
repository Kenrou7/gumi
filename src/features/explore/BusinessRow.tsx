import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, Text, View } from 'react-native';

import { useColors } from '@/design/ThemeProvider';

import type { ExploreBusiness } from './exploreApi';
import { flavorFor, upcomingClassesLabel, type ShopFlavor } from './exploreLogic';

// Full class names (not built from strings) so NativeWind can see them at build time.
const FLAVOR_BG: Record<ShopFlavor, string> = {
  raspberrySoft: 'bg-raspberrySoft',
  mintSoft: 'bg-mintSoft',
  lemonSoft: 'bg-lemonSoft',
  sunken: 'bg-sunken',
};

type BusinessRowProps = { business: ExploreBusiness; onOpen: () => void };

/** A shop in the Explorar list: its gummy initial, where it is and how busy its week looks. */
export function BusinessRow({ business, onOpen }: BusinessRowProps) {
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
      <View
        aria-hidden
        importantForAccessibility="no-hide-descendants"
        className={`h-12 w-12 items-center justify-center rounded-card ${FLAVOR_BG[flavorFor(business.slug)]}`}
      >
        <Text className="font-display text-title text-ink">
          {business.name.trim().charAt(0).toUpperCase()}
        </Text>
      </View>
      <View className="shrink grow gap-1">
        <Text className="font-heading text-lead text-ink">{business.name}</Text>
        {business.address ? (
          <View className="flex-row items-center gap-1">
            <Ionicons aria-hidden name="location-outline" size={16} color={colors.inkSoft} />
            <Text className="shrink font-body text-small text-inkSoft">{business.address}</Text>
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
