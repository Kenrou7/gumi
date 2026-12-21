import { Text, View } from 'react-native';

import { IconButton } from './IconButton';

type SectionHeaderProps = {
  title: string;
  /** Accessible name and hover text of the pencil, e.g. "Editar cómo te pagan". */
  editLabel: string;
  onEdit: () => void;
};

/** A section's title with its one pencil, which opens the edit modal. */
export function SectionHeader({ title, editLabel, onEdit }: SectionHeaderProps) {
  return (
    <View className="flex-row items-center justify-between gap-2 self-stretch">
      <Text accessibilityRole="header" className="shrink font-heading text-title text-ink">
        {title}
      </Text>
      <IconButton icon="pencil" label={editLabel} onPress={onEdit} />
    </View>
  );
}
