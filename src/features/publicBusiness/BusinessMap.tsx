import { useState } from 'react';
import { Image, Linking, Pressable, Text, View } from 'react-native';

import { useTheme } from '@/design/ThemeProvider';

import { directionsUrl } from './businessLinks';
import { hasMap, mapImageUrl, mapLabel } from './mapLogic';
import type { PublicBusiness } from './publicApi';

const MAP_HEIGHT = 160;

type BusinessMapProps = { slug: string; business: PublicBusiness };

/**
 * Small static map with the shop's pin; tapping it opens the directions. Nothing at all without
 * coordinates, or when the image can't load (no broken-image box; the failure goes to the console).
 */
export function BusinessMap({ slug, business }: BusinessMapProps) {
  const { scheme } = useTheme();
  const [failed, setFailed] = useState(false);
  const base = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const directions = directionsUrl(business);
  if (!base || !hasMap(business) || !directions || failed) return null;

  const label = mapLabel(business);
  return (
    <View className="gap-1">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={() =>
          Linking.openURL(directions).catch((error) =>
            console.error('No se pudo abrir el link', error),
          )
        }
        // The border keeps the map apart from the page in both themes (3:1 against the canvas).
        className="self-stretch overflow-hidden rounded-card border-2 border-inkSoft bg-sunken"
        // Fixed height so the page doesn't jump while the image loads.
        style={{ height: MAP_HEIGHT }}
        // react-native-web forwards `title` to the DOM: hover description on web.
        {...({ title: label } as object)}
      >
        <Image
          source={{ uri: mapImageUrl(base, slug, scheme) }}
          accessible={false}
          resizeMode="cover"
          style={{ width: '100%', height: '100%' }}
          onError={(event) => {
            // Hidden for the visitor, but never silent: the console says why (jisCNox7).
            console.error('No se pudo cargar el mapa del comercio', slug, event.nativeEvent);
            setFailed(true);
          }}
        />
      </Pressable>
      <Text className="font-body text-caption text-inkSoft">
        © OpenStreetMap · Powered by Geoapify
      </Text>
    </View>
  );
}
