import { useRouter } from 'expo-router';
import { Text, View } from 'react-native';

import { homeLogo } from '@/design/tokens';
import { PublicDeletionLinks } from '@/features/account/PublicDeletionLinks';
import { TeachPrompt } from '@/features/explore/TeachPrompt';
import { Button } from '@/ui/Button';
import { GummyBlob } from '@/ui/GummyBlob';
import { Screen } from '@/ui/Screen';
import { TextLink } from '@/ui/TextLink';

export function HomeScreen() {
  const router = useRouter();

  return (
    <Screen pullToRefresh={false}>
      <View className="items-center gap-10 pt-8">
        {/* Fixed height: the blob is absolutely placed, so without it the tagline sits on top of it. */}
        <View className="items-center justify-center" style={{ height: homeLogo.area }}>
          <View className="absolute">
            <GummyBlob size={homeLogo.blob} />
          </View>
          <Text accessibilityRole="header" className="font-display text-white text-wordmark">
            Gumi
          </Text>
        </View>
        <Text className="max-w-measureNarrow text-center font-body text-lead text-ink">
          Tus reservas, en un solo lugar.
        </Text>
        <View className="w-full max-w-measureNarrow">
          <Button label="Ingresar" block onPress={() => router.push('/ingresar')} />
        </View>
        <Text className="text-center font-body text-body text-ink">
          ¿Querés reservar? <TextLink label="Explorá comercios" href="/explorar" />
        </Text>
        <View className="w-full max-w-measureNarrow">
          <TeachPrompt />
        </View>
        <View className="flex-row flex-wrap justify-center gap-5">
          <TextLink standalone label="Términos y condiciones" href="/terminos" />
          <TextLink standalone label="Política de privacidad" href="/privacidad" />
        </View>
        <PublicDeletionLinks />
      </View>
    </Screen>
  );
}
