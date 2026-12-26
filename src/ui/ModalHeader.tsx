import { Text, View } from 'react-native';

import { IconButton } from './IconButton';

type Props = {
  title: string;
  onClose: () => void;
  disabled?: boolean;
};

/** Title of a modal with the X ("Cerrar") at the top right: every modal closes the same way. */
export function ModalHeader({ title, onClose, disabled = false }: Props) {
  return (
    <View className="flex-row items-start justify-between gap-3">
      <Text accessibilityRole="header" className="flex-1 font-heading text-title text-ink">
        {title}
      </Text>
      <IconButton icon="close" label="Cerrar" disabled={disabled} onPress={onClose} />
    </View>
  );
}
