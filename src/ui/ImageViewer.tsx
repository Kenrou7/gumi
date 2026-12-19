import { Image, Text, View } from 'react-native';

import { PanelModal } from '@/features/schedule/PanelModal';

import { IconButton } from './IconButton';

type ImageViewerProps = {
  uri: string;
  /** Who or what the picture is ("Ana", "Estudio Gumi"): shown above it and used as its name. */
  title: string;
  onClose: () => void;
};

/**
 * Full-size look at a profile photo or a shop logo. Backdrop tap, Escape and the back button
 * close it (PanelModal); the close icon is there for whoever can't see the backdrop.
 */
export function ImageViewer({ uri, title, onClose }: ImageViewerProps) {
  return (
    <PanelModal onClose={onClose}>
      <View className="flex-row items-center justify-between gap-3">
        <Text accessibilityRole="header" className="flex-1 font-heading text-lead text-ink">
          {title}
        </Text>
        <IconButton icon="close" label="Cerrar" onPress={onClose} />
      </View>
      <Image
        source={{ uri }}
        accessibilityLabel={title}
        resizeMode="contain"
        className="w-full rounded-card bg-sunken"
        style={{ aspectRatio: 1 }}
      />
    </PanelModal>
  );
}
