import Ionicons from '@expo/vector-icons/Ionicons';
import { Text, View } from 'react-native';

import { useColors } from '@/design/ThemeProvider';
import { canCreateBusiness, CREATE_BUSINESS_PATH } from '@/features/auth/accessState';
import { useAuth } from '@/features/auth/AuthProvider';
import { IconButton } from '@/ui/IconButton';
import { TextLink } from '@/ui/TextLink';

import { useTeachPromptDismissed } from './teachPromptPrefs';

/**
 * A small, quiet invitation to open a business, for signed-in people without one. Students
 * shouldn't feel pushed: one line, no colors of its own, and it can be closed for good.
 */
export function TeachPrompt() {
  const colors = useColors();
  const { access } = useAuth();
  const [dismissed, dismiss] = useTeachPromptDismissed();
  if (!canCreateBusiness(access) || dismissed !== false) return null;

  return (
    <View className="flex-row items-center gap-3 self-stretch rounded-card border-2 border-hairline bg-surface py-1 pl-4 pr-1">
      <Ionicons name="storefront-outline" size={22} color={colors.inkSoft} />
      <View className="flex-1 flex-row flex-wrap items-center">
        <Text className="font-body text-small text-inkSoft">¿Das clases? </Text>
        <TextLink label="Abrí tu comercio gratis" href={CREATE_BUSINESS_PATH} standalone />
      </View>
      <IconButton icon="close" label="No mostrar más" onPress={dismiss} />
    </View>
  );
}
