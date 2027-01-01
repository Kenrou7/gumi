import { useRouter, type Href } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { PlanNotice } from './PlanNotice';
import { planChipLabel } from './planLogic';
import { usePlanStatus } from './usePlanStatus';

/**
 * Under the panel title: a small tag with the plan ("Gratis · Probá premium") and the limit
 * notices. Renders nothing while the plans switch is off. Never in the navigation bar.
 */
export function PlanPanelHeader({ businessId }: { businessId: string }) {
  const { status } = usePlanStatus(businessId);
  const router = useRouter();
  if (!status) return null;
  const label = planChipLabel(status, new Date());

  return (
    <View className="gap-3 self-stretch">
      {label ? (
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={`${label}. Abrir el plan del comercio`}
          onPress={() => router.push('/comercio/datos' as Href)}
          className="min-h-touch self-start justify-center rounded-pill bg-lemonSoft px-4"
        >
          <Text className="font-bodyBold text-caption text-lemon">{label}</Text>
        </Pressable>
      ) : null}
      <PlanNotice businessId={businessId} />
    </View>
  );
}
