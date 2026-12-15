import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { EXPLORE_FILTER_KEY } from '@/features/explore/exploreFilterPrefs';
import type { MyBusiness } from '@/features/myBusinesses/myBusinessesLogic';
import { Button } from '@/ui/Button';

import { reserveTarget } from './agendaLogic';

type Props = {
  businesses: Pick<MyBusiness, 'slug' | 'name'>[];
  /** The screen's main action when the agenda is empty. */
  primary?: boolean;
};

/** "Reservar clase": the shop's schedule, a picker when there are several, or Comercios > Todos. */
export function ReserveClassButton({ businesses, primary = true }: Props) {
  const router = useRouter();
  const [choosing, setChoosing] = useState(false);

  async function press() {
    const target = reserveTarget(businesses);
    if (target.kind === 'business') {
      router.push(`/${target.slug}`);
    } else if (target.kind === 'choose') {
      setChoosing((open) => !open);
    } else {
      // Nothing to pick from yet: open Comercios on "Todos", not on an empty "Mis comercios".
      await AsyncStorage.setItem(EXPLORE_FILTER_KEY, 'all');
      router.push('/explorar');
    }
  }

  return (
    <View className="gap-3 self-start">
      <Button
        label="Reservar clase"
        variant={primary ? 'primary' : 'secondary'}
        onPress={() => void press()}
      />
      {choosing ? (
        <View className="gap-2" accessibilityRole="menu" accessibilityLabel="Elegí un comercio">
          <Text className="font-bodyBold text-body text-ink">¿En qué comercio?</Text>
          {businesses.map((business) => (
            <Button
              key={business.slug}
              label={business.name}
              variant="secondary"
              onPress={() => router.push(`/${business.slug}`)}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}
