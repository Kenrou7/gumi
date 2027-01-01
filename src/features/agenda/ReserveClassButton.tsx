import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { EXPLORE_FILTER_KEY } from '@/features/explore/exploreFilterPrefs';
import type { MyBusiness } from '@/features/myBusinesses/myBusinessesLogic';
import { PanelModal } from '@/features/schedule/PanelModal';
import { Button } from '@/ui/Button';
import { ModalHeader } from '@/ui/ModalHeader';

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
      setChoosing(true);
    } else {
      // Nothing to pick from yet: open Comercios on "Todos", not on an empty "Mis comercios".
      await AsyncStorage.setItem(EXPLORE_FILTER_KEY, 'all');
      router.push('/explorar');
    }
  }

  return (
    <View className="gap-3 self-start">
      <Button
        label="Nueva reserva"
        variant={primary ? 'primary' : 'secondary'}
        onPress={() => void press()}
      />
      {choosing ? (
        <PanelModal onClose={() => setChoosing(false)}>
          <ModalHeader title="¿En qué comercio?" onClose={() => setChoosing(false)} />
          <View className="gap-2" accessibilityRole="menu" accessibilityLabel="Elegí un comercio">
            {businesses.map((business) => (
              <Button
                key={business.slug}
                label={business.name}
                variant="secondary"
                onPress={() => {
                  setChoosing(false);
                  router.push(`/${business.slug}`);
                }}
              />
            ))}
          </View>
        </PanelModal>
      ) : null}
    </View>
  );
}
