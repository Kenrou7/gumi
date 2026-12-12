import { Text, View } from 'react-native';

import { IconButton } from './IconButton';

type ReadFieldProps = {
  label: string;
  /** Already-loaded value shown as plain text; empty shows the placeholder. */
  value: string;
  placeholder?: string;
  onEdit: () => void;
};

/** A saved value as text, with a pencil that switches it to edit mode (avoids accidental edits). */
export function ReadField({ label, value, placeholder = 'Sin cargar', onEdit }: ReadFieldProps) {
  const editLabel = `Editar ${label.toLowerCase()}`;
  return (
    <View className="flex-row items-center gap-2 self-stretch">
      <View className="flex-1 gap-1">
        <Text className="font-bodyStrong text-small text-ink">{label}</Text>
        <Text className={`font-body text-body ${value ? 'text-ink' : 'text-inkSoft'}`}>
          {value || placeholder}
        </Text>
      </View>
      <IconButton icon="pencil" label={editLabel} onPress={onEdit} />
    </View>
  );
}
