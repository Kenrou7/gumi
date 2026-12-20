import type { ReactNode } from 'react';
import { Image, Text, View } from 'react-native';

import { sizes } from '@/design/tokens';
import { PanelModal } from '@/features/schedule/PanelModal';

import { IconButton } from './IconButton';

type ImageViewerProps = {
  /** The picture to show big; null when there is none yet (only the actions show). */
  uri: string | null;
  /** Who or what the picture is ("Ana", "Estudio Gumi"): shown above it and used as its name. */
  title: string;
  onClose: () => void;
  /** Options under the picture (change, remove…), for the owner of the image. */
  children?: ReactNode;
};

/**
 * Full-size look at a profile photo or a shop logo. Backdrop tap, Escape and the back button
 * close it (PanelModal); the close icon is there for whoever can't see the backdrop.
 */
export function ImageViewer({ uri, title, onClose, children }: ImageViewerProps) {
  return (
    <PanelModal onClose={onClose}>
      <View className="flex-row items-center justify-between gap-3">
        <Text accessibilityRole="header" className="flex-1 font-heading text-lead text-ink">
          {title}
        </Text>
        <IconButton icon="close" label="Cerrar" onPress={onClose} />
      </View>
      {uri ? (
        <Image
          source={{ uri }}
          accessibilityLabel={title}
          resizeMode="contain"
          className="w-full self-center rounded-card bg-sunken"
          // With options below, a smaller picture keeps them on screen without scrolling.
          style={{ aspectRatio: 1, maxWidth: children ? sizes.measureNarrow : undefined }}
        />
      ) : null}
      {children}
    </PanelModal>
  );
}
