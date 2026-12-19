import { useState } from 'react';
import { Image, Text, View } from 'react-native';

import { initialsOf } from '@/features/account/avatarLogic';
import { logoUrl } from '@/features/business/logoLogic';
import { flavorFor, type ShopFlavor } from '@/features/explore/exploreLogic';

import { EnlargeableImage } from './EnlargeableImage';

// Full class names (not built from strings) so NativeWind can see them at build time.
const FLAVOR_BG: Record<ShopFlavor, string> = {
  raspberrySoft: 'bg-raspberrySoft',
  mintSoft: 'bg-mintSoft',
  lemonSoft: 'bg-lemonSoft',
  sunken: 'bg-sunken',
};

type BusinessLogoProps = {
  name: string;
  /** Picks the placeholder color, so a shop keeps its flavor everywhere it shows. */
  slug: string;
  /** Storage path of the logo; without one (or if it fails to load) we show initials. */
  path?: string | null;
  size?: number;
  /** Tapping the logo opens it big. Leave off where the logo already sits in a tap target. */
  enlargeable?: boolean;
};

/**
 * Decorative: the shop name is always written next to it, so screen readers skip it.
 * Initials are text, not just color, so it never relies on color alone.
 */
export function BusinessLogo({
  name,
  slug,
  path,
  size = 48,
  enlargeable = false,
}: BusinessLogoProps) {
  // Remember which path failed, so a new logo gets a fresh try without an effect.
  const [failedPath, setFailedPath] = useState<string | null>(null);
  const base = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const showLogo = Boolean(path && base) && failedPath !== path;
  const frame = { width: size, height: size, borderRadius: size / 4 };

  const thumb = (
    <View
      aria-hidden
      importantForAccessibility="no-hide-descendants"
      className={`items-center justify-center overflow-hidden ${FLAVOR_BG[flavorFor(slug)]}`}
      style={frame}
    >
      {showLogo && path && base ? (
        <Image
          source={{ uri: logoUrl(base, path) }}
          style={frame}
          onError={() => setFailedPath(path)}
          accessible={false}
        />
      ) : (
        <Text
          className="font-display text-ink"
          style={{ fontSize: Math.round(size * 0.4) }}
          maxFontSizeMultiplier={1}
        >
          {initialsOf(name)}
        </Text>
      )}
    </View>
  );

  if (!enlargeable) return thumb;
  const bigUri = showLogo && path && base ? logoUrl(base, path) : null;
  return (
    <EnlargeableImage uri={bigUri} title={name} kind="logo" size={size}>
      {thumb}
    </EnlargeableImage>
  );
}
