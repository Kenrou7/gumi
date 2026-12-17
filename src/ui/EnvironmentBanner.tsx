import { Text, View } from 'react-native';

/** Only the dev deploy sets EXPO_PUBLIC_ENV=development; production and local show nothing. */
export function isTestEnvironment(env: string | undefined = process.env.EXPO_PUBLIC_ENV): boolean {
  return env === 'development';
}

/** Small strip so nobody mistakes dev.gumi.ar (its own database) for the real product. */
export function EnvironmentBanner() {
  if (!isTestEnvironment()) return null;
  return (
    <View
      accessibilityRole="alert"
      accessibilityLabel="Entorno de prueba"
      className="items-center bg-lemonSoft px-3 py-1"
    >
      <Text className="font-bodyBold text-caption text-lemon">Entorno de prueba</Text>
    </View>
  );
}
