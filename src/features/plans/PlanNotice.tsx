import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { useColors } from '@/design/ThemeProvider';
import { PanelModal } from '@/features/schedule/PanelModal';
import { Button } from '@/ui/Button';
import { IconButton } from '@/ui/IconButton';
import { ModalHeader } from '@/ui/ModalHeader';

import {
  HIDDEN_MESSAGE,
  SOFT_OVER_MESSAGE,
  consequences,
  nearLimitMessage,
  planNotice,
} from './planLogic';
import { TrialOfferModal } from './TrialOfferModal';
import { usePlanStatus } from './usePlanStatus';
import { useNoticeSnooze } from './useNoticeSnooze';

type Props = {
  businessId: string;
  /** Inside the Plan section: always shown, no close button and no link to itself. */
  always?: boolean;
};

/**
 * Warnings about the client limit. Near the limit it can be closed and comes back every few days;
 * once the business is out of Explorar the notice is fixed (it cannot be closed).
 */
export function PlanNotice({ businessId, always = false }: Props) {
  const { status, refresh } = usePlanStatus(businessId);
  const colors = useColors();
  const router = useRouter();
  const [snoozed, snooze] = useNoticeSnooze(businessId, status?.warningDays ?? 3);
  const [explaining, setExplaining] = useState(false);
  const [offering, setOffering] = useState(false);
  if (!status) return null;

  const kind = planNotice(status);
  if (kind === 'none' || (kind === 'near' && !always && snoozed !== false)) return null;

  const message =
    kind === 'near'
      ? nearLimitMessage(status)
      : kind === 'over-hidden'
        ? HIDDEN_MESSAGE
        : SOFT_OVER_MESSAGE;
  const fixed = kind === 'over-hidden';

  return (
    <View
      accessibilityRole="alert"
      className="gap-3 self-stretch rounded-input border-2 border-orange bg-orangeSoft p-4"
    >
      <View className="flex-row items-start gap-2">
        <Ionicons name="alert-circle-outline" size={22} color={colors.orange} accessible={false} />
        <Text className="flex-1 font-body text-body text-ink">{message}</Text>
        {kind === 'near' && !always ? (
          <IconButton icon="close" label="Cerrar el aviso por ahora" onPress={snooze} />
        ) : null}
      </View>
      <View className="flex-row flex-wrap gap-2">
        {kind === 'near' || fixed ? (
          <Button
            label="¿Qué pasa si no me uno?"
            variant="secondary"
            onPress={() => setExplaining(true)}
          />
        ) : null}
        {fixed && !always ? (
          <Button
            label="Ver plan"
            variant="ghost"
            onPress={() => router.push('/comercio/datos' as Href)}
          />
        ) : null}
      </View>
      {explaining ? (
        <PanelModal onClose={() => setExplaining(false)}>
          <ModalHeader title="¿Qué pasa si no me uno?" onClose={() => setExplaining(false)} />
          {consequences(status).map((line) => (
            <View key={line} className="flex-row gap-2">
              <Text className="font-body text-body text-ink">•</Text>
              <Text className="flex-1 font-body text-body text-ink">{line}</Text>
            </View>
          ))}
          {status.trialAvailable ? (
            <Button
              label="Probar premium 14 días gratis"
              icon="sparkles-outline"
              onPress={() => {
                setExplaining(false);
                setOffering(true);
              }}
            />
          ) : null}
        </PanelModal>
      ) : null}
      {offering ? (
        <TrialOfferModal
          businessId={businessId}
          onClose={() => setOffering(false)}
          onStarted={() => void refresh()}
        />
      ) : null}
    </View>
  );
}
