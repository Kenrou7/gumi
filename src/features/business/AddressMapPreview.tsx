import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Text, View } from 'react-native';

import { useMotion } from '@/design/MotionProvider';
import { useColors, useTheme } from '@/design/ThemeProvider';
import { getSupabase } from '@/lib/supabase/client';

import type { Coordinates } from './locationLogic';
import { fetchMapPreview } from './previewApi';

const PREVIEW_HEIGHT = 160;

type State = { key: string; uri: string | null; failed: boolean };

/**
 * The map of the picked address, so the teacher can check the pin is in the right place. Follows
 * the point: a new suggestion loads a new map. A failure says so (and goes to the console).
 */
export function AddressMapPreview({ location }: { location: Coordinates }) {
  const { scheme } = useTheme();
  const colors = useColors();
  const { reduced } = useMotion();
  const [state, setState] = useState<State | null>(null);
  const key = `${location.latitude},${location.longitude},${scheme}`;

  useEffect(() => {
    let stale = false;
    fetchMapPreview(getSupabase(), location, scheme)
      .then((uri) => {
        if (!stale) setState({ key, uri, failed: false });
      })
      .catch((error: unknown) => {
        console.error('No se pudo cargar el mapa de la dirección', error);
        if (!stale) setState({ key, uri: null, failed: true });
      });
    return () => {
      stale = true;
    };
  }, [key, location, scheme]);

  const current = state?.key === key ? state : null;
  return (
    <View className="gap-1">
      <View
        accessibilityLabel={current?.uri ? 'Mapa de la dirección elegida' : undefined}
        className="items-center justify-center self-stretch overflow-hidden rounded-card border-2 border-inkSoft bg-sunken"
        style={{ height: PREVIEW_HEIGHT }}
      >
        {current?.uri ? (
          <Image
            source={{ uri: current.uri }}
            accessible={false}
            resizeMode="cover"
            style={{ width: '100%', height: '100%' }}
          />
        ) : current?.failed ? (
          <Text
            accessibilityLiveRegion="polite"
            className="px-4 text-center font-body text-small text-ink"
          >
            No pudimos mostrar el mapa. La dirección igual queda confirmada.
          </Text>
        ) : (
          <View accessibilityLiveRegion="polite" className="flex-row items-center gap-3">
            <ActivityIndicator size="small" color={colors.raspberry} animating={!reduced} />
            <Text className="font-body text-small text-ink">Cargando el mapa…</Text>
          </View>
        )}
      </View>
      <Text className="font-body text-caption text-inkSoft">
        © OpenStreetMap · Powered by Geoapify
      </Text>
    </View>
  );
}
