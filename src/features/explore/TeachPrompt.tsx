import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { Text, View } from 'react-native';

import { useColors } from '@/design/ThemeProvider';
import { canCreateBusiness, CREATE_BUSINESS_PATH } from '@/features/auth/accessState';
import { useAuth } from '@/features/auth/AuthProvider';
import { rememberTeachIntent } from '@/features/auth/teachIntent';
import { IconButton } from '@/ui/IconButton';
import { TextLink } from '@/ui/TextLink';

import { useTeachPromptDismissed } from './teachPromptPrefs';

/**
 * A small, quiet invitation to open a business, for signed-in people without one and for visitors
 * without a session. Students shouldn't feel pushed: one line, no colors of its own, and it can be
 * closed for good. Without a session it goes through Ingresar carrying the "dar clases" answer,
 * which the gate picks up once the account is ready (same as answering it at sign-up).
 */
export function TeachPrompt() {
  const colors = useColors();
  const router = useRouter();
  const { access } = useAuth();
  const [dismissed, dismiss] = useTeachPromptDismissed();
  const signedOut = access.status === 'signedOut';
  if (!(signedOut || canCreateBusiness(access)) || dismissed !== false) return null;

  const signInToTeach = () => {
    rememberTeachIntent(true)
      .catch((error: unknown) => console.error('No se pudo guardar que quiere dar clases', error))
      .finally(() => router.push('/ingresar'));
  };

  return (
    <View className="flex-row items-center gap-3 self-stretch rounded-card border-2 border-hairline bg-surface py-1 pl-4 pr-1">
      <Ionicons name="storefront-outline" size={22} color={colors.inkSoft} />
      <View className="flex-1 flex-row flex-wrap items-center">
        <Text className="font-body text-small text-inkSoft">¿Das clases? </Text>
        {signedOut ? (
          <TextLink label="Abrí tu comercio gratis" onPress={signInToTeach} standalone />
        ) : (
          <TextLink label="Abrí tu comercio gratis" href={CREATE_BUSINESS_PATH} standalone />
        )}
      </View>
      <IconButton icon="close" label="No mostrar más" onPress={dismiss} />
    </View>
  );
}
