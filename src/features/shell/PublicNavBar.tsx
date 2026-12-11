import { useRouter } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { useAuth } from '@/features/auth/AuthProvider';
import { Button } from '@/ui/Button';

import { publicNavFor } from './publicNav';

/** Top bar of the public pages (Explorar, business links) when there's no ready account. */
export function PublicNavBar() {
  const router = useRouter();
  const { access } = useAuth();
  const nav = publicNavFor(access);
  if (!nav) return null;
  const { home, primary } = nav;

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
      {primary ? (
        <Button label={primary.label} onPress={() => router.navigate(primary.href)} />
      ) : null}
    </View>
  );
}
