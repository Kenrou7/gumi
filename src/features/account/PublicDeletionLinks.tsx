import { View } from 'react-native';

import { TextLink } from '@/ui/TextLink';

import { PUBLIC_DELETION_LINKS, PUBLIC_DELETION_PATHS } from './publicDeletionLogic';

/** The Botón de baja and de arrepentimiento, in view from the first visit (Disp. 954/2025). */
export function PublicDeletionLinks() {
  return (
    <View className="flex-row flex-wrap justify-center gap-5">
      {PUBLIC_DELETION_LINKS.map(({ kind, label }) => (
        <TextLink key={kind} standalone label={label} href={PUBLIC_DELETION_PATHS[kind]} />
      ))}
    </View>
  );
}
