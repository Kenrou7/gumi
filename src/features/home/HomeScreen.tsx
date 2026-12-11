import { useRouter } from 'expo-router';
import { Text, View } from 'react-native';

import { Button } from '@/ui/Button';
import { GummyBlob } from '@/ui/GummyBlob';
import { Screen } from '@/ui/Screen';
import { TextLink } from '@/ui/TextLink';

export function HomeScreen() {
  const router = useRouter();

  return (
    <Screen>
      <View className="items-center gap-8 pt-16">
        <View className="items-center justify-center">
          <View className="absolute">
            <GummyBlob size={230} />
          </View>
          <Text
            accessibilityRole="header"
            className="font-display text-white text-[88px] leading-[100px]"
          >
            Gumi
          </Text>
        </View>
        <Text className="max-w-[320px] text-center font-body text-lead text-ink">
          Tus clases y turnos, en un solo lugar.
        </Text>
        <View className="w-full max-w-[320px]">
          <Button label="Ingresar" block onPress={() => router.push('/ingresar')} />
        </View>
        <Text className="text-center font-body text-body text-ink">
          ¿Buscás clases? <TextLink label="Explorá comercios" href="/explorar" />
        </Text>
        <View className="flex-row flex-wrap justify-center gap-5">
          <TextLink standalone label="Términos y condiciones" href="/terminos" />
          <TextLink standalone label="Política de privacidad" href="/privacidad" />
        </View>
      </View>
    </Screen>
  );
}
