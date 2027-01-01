import { useState } from 'react';
import { Text, View } from 'react-native';

import { getSupabase } from '@/lib/supabase/client';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { useToast } from '@/ui/toast/ToastProvider';

import { expirePremiumTrial } from './planApi';
import { PlanNotice } from './PlanNotice';
import { clientLimitLabel, formatPlanPrice, packLimitLabel, trialDaysLeft } from './planLogic';
import { TrialOfferModal } from './TrialOfferModal';
import { usePlanStatus } from './usePlanStatus';

/** "Plan" in Mi comercio: current plan, its limits and the premium trial. Hidden while the switch is off. */
export function PlanSection({ businessId }: { businessId: string }) {
  const { status, refresh } = usePlanStatus(businessId);
  const showToast = useToast();
  const [offering, setOffering] = useState(false);
  if (!status) return null;

  const days = trialDaysLeft(status.trialEndsAt, new Date());

  async function expireTrial() {
    try {
      await expirePremiumTrial(getSupabase(), businessId);
      await refresh();
    } catch (error) {
      console.error('No se pudo adelantar el vencimiento de la prueba', error);
      showToast('No pudimos adelantar el vencimiento.', 'error');
    }
  }

  return (
    <Card>
      <Text accessibilityRole="header" className="font-heading text-title text-ink">
        Plan
      </Text>
      <View className="gap-1">
        <Text className="font-bodyBold text-body text-ink">
          {status.priceArs
            ? `${status.planName} · ${formatPlanPrice(status.priceArs)}`
            : status.planName}
        </Text>
        {days !== null ? (
          <Text className="font-body text-body text-inkSoft">
            Prueba premium: te {days === 1 ? 'queda' : 'quedan'} {days}{' '}
            {days === 1 ? 'día' : 'días'}.
          </Text>
        ) : null}
        <Text className="font-body text-body text-inkSoft">
          {clientLimitLabel(status.maxActiveMembers)}: tenés {status.activeClients}.
        </Text>
        <Text className="font-body text-body text-inkSoft">
          {packLimitLabel(status.maxPacks)}: tenés {status.activePacks}{' '}
          {status.activePacks === 1 ? 'pack' : 'packs'}.
        </Text>
        {status.featured ? (
          <Text className="font-body text-body text-inkSoft">
            Destacado: salís primero en Explorar y con sello en el mapa.
          </Text>
        ) : null}
      </View>
      <PlanNotice businessId={businessId} always />
      {status.trialAvailable ? (
        <Button
          label="Probar premium 14 días gratis"
          icon="sparkles-outline"
          variant="secondary"
          onPress={() => setOffering(true)}
        />
      ) : null}
      {status.devTools && days !== null ? (
        <Button
          label="Adelantar el vencimiento (solo pruebas)"
          variant="ghost"
          onPress={() => void expireTrial()}
        />
      ) : null}
      {offering ? (
        <TrialOfferModal
          businessId={businessId}
          onClose={() => setOffering(false)}
          onStarted={() => void refresh()}
        />
      ) : null}
    </Card>
  );
}
