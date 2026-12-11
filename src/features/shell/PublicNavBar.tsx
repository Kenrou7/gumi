import { useRouter } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { useAuth } from '@/features/auth/AuthProvider';
import { Button } from '@/ui/Button';

import { publicNavFor, type PublicPage } from './publicNav';

/** Top bar of the public pages (Explorar, business links): brand home plus a way into the app. */
export function PublicNavBar({ page }: { page: PublicPage }) {
  const router = useRouter();
  const { access } = useAuth();
  const { home, explore, primary } = publicNavFor(access, page);

  return (
    <View
      accessibilityRole="navigation"
      className="flex-row flex-wrap items-center justify-between gap-2 border-b border-hairline pb-3"
    >
      <Pressable
        accessibilityRole="link"
        accessibilityLabel="Gumi, ir al inicio"
        onPress={() => router.navigate(home)}
        className="min-h-[44px] justify-center"
      >
        <Text className="font-display text-title text-raspberry">Gumi</Text>
      </Pressable>
      <View className="flex-row flex-wrap items-center gap-1">
        {explore ? (
          <Button
            label={explore.label}
            variant="ghost"
            onPress={() => router.navigate(explore.href)}
          />
        ) : null}
        {primary ? (
          <Button label={primary.label} onPress={() => router.navigate(primary.href)} />
        ) : null}
      </View>
    </View>
  );
}
