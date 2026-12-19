import { useState } from 'react';
import { Image, Text, View } from 'react-native';

import { avatarUrl, initialsOf } from '@/features/account/avatarLogic';

import { EnlargeableImage } from './EnlargeableImage';

type AvatarProps = {
  fullName: string;
  /** Storage path of the photo; without one (or if it fails to load) we show initials. */
  path?: string | null;
  size?: number;
  /** Tapping the photo opens it big. Leave off where the avatar already sits in a tap target. */
  enlargeable?: boolean;
};

/**
 * Decorative: the name is always written next to it, so screen readers skip it.
 * Initials are text, not just color, so the avatar never relies on color alone.
 */
export function Avatar({ fullName, path, size = 40, enlargeable = false }: AvatarProps) {
  // Remember which path failed, so a new photo gets a fresh try without an effect.
  const [failedPath, setFailedPath] = useState<string | null>(null);
  const failed = failedPath === path;

  const base = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const showPhoto = Boolean(path && base) && !failed;
  const frame = { width: size, height: size, borderRadius: size / 2 };

  const thumb = (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className="items-center justify-center overflow-hidden bg-raspberrySoft"
      style={frame}
    >
      {showPhoto && path && base ? (
        <Image
          source={{ uri: avatarUrl(base, path) }}
          style={frame}
          onError={() => setFailedPath(path ?? null)}
          accessible={false}
        />
      ) : (
        <Text
          className="font-bodyBold text-raspberry"
          style={{ fontSize: Math.round(size * 0.4) }}
          maxFontSizeMultiplier={1}
        >
          {initialsOf(fullName)}
        </Text>
      )}
    </View>
  );

  if (!enlargeable) return thumb;
  const bigUri = showPhoto && path && base ? avatarUrl(base, path) : null;
  return (
    <EnlargeableImage uri={bigUri} title={fullName} kind="foto" size={size}>
      {thumb}
    </EnlargeableImage>
  );
}
