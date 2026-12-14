import Ionicons from '@expo/vector-icons/Ionicons';
import { View } from 'react-native';

import { useColors } from '@/design/ThemeProvider';
import type { ProfileBadge } from '@/features/account/accountApi';
import { Avatar } from '@/ui/Avatar';

import { NAV_ICON_SIZE } from './NavButton';

/** The person's photo (or initials) as the Perfil icon; a ring marks it as current. */
export function ProfileGlyph({ profile, selected }: { profile: ProfileBadge; selected: boolean }) {
  const colors = useColors();
  if (!profile.fullName) {
    return (
      <Ionicons
        name={selected ? 'person-circle' : 'person-circle-outline'}
        color={selected ? colors.raspberryPressed : colors.inkSoft}
        size={NAV_ICON_SIZE}
      />
    );
  }
  return (
    <View
      className={`rounded-pill border-2 ${selected ? 'border-raspberryPressed' : 'border-transparent'}`}
    >
      <Avatar fullName={profile.fullName} path={profile.avatarPath} size={NAV_ICON_SIZE + 2} />
    </View>
  );
}
