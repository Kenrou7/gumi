import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text } from 'react-native';

import { useUserId } from '@/features/auth/AuthProvider';
import { SETUP_PARAM, setupTarget } from '@/features/readiness/readinessLogic';
import { getSupabase } from '@/lib/supabase/client';
import { PaymentInfoSection } from '@/features/payment/PaymentInfoSection';
import { PricingSection } from '@/features/pricing/PricingSection';
import { BusinessQrCard } from '@/features/publicBusiness/BusinessQrCard';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Screen } from '@/ui/Screen';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { useToast } from '@/ui/toast/ToastProvider';

import { loadMyBusiness, updateBusiness, type Business } from './businessApi';
import {
  CancellationField,
  ContactFields,
  ExploreVisibilityField,
  NameField,
} from './BusinessFields';
import { LogoSection } from './LogoSection';
import { PauseSection } from './PauseSection';
import { validateBusinessProfile, type BusinessProfileErrors } from './validation';

/** "Mi comercio": edit the profile and the cancellation rule. The public link stays fixed. */
export function MyBusinessScreen() {
  const userId = useUserId();
  const showToast = useToast();
  const [business, setBusiness] = useState<Business | null>(null);
  const [failed, setFailed] = useState(false);
  const [errors, setErrors] = useState<BusinessProfileErrors>({});
  const [busy, setBusy] = useState(false);

  const [attempt, setAttempt] = useState(0);
  const router = useRouter();
  // "?abrir=precio|cobro" (from "Para abrir reservas"): focus that field, then drop the param.
  const target = setupTarget(useLocalSearchParams<{ [SETUP_PARAM]?: string }>()[SETUP_PARAM]);
  const clearTarget = () => router.setParams({ [SETUP_PARAM]: undefined });

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    loadMyBusiness(getSupabase(), userId)
      .then((loaded) => {
        if (cancelled) return;
        setBusiness(loaded);
        setFailed(false);
      })
      .catch((error: unknown) => {
        console.error('No se pudo leer el comercio', error);
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [userId, attempt]);

  async function save() {
    if (!business) return;
    const found = validateBusinessProfile(business);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setBusy(true);
    try {
      await updateBusiness(getSupabase(), business.id, business);
      showToast('Guardamos los cambios.', 'success');
    } catch (error) {
      console.error('No se pudo guardar el comercio', error);
      showToast('No pudimos guardar los cambios. Probá de nuevo.', 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <ScreenHeader title="Datos del comercio" subtitle="Lo que ven tus alumnos." />
      {failed ? (
        <Card>
          <Text className="font-body text-body text-ink">No pudimos cargar tu comercio.</Text>
          <Button label="Reintentar" variant="secondary" onPress={() => setAttempt(attempt + 1)} />
        </Card>
      ) : null}
      {business ? (
        <Card>
          <LogoSection
            businessId={business.id}
            name={business.name}
            slug={business.slug}
            path={business.logoPath}
            onChange={(logoPath) => setBusiness({ ...business, logoPath })}
          />
          <NameField
            value={business}
            onChange={(next) => setBusiness({ ...business, ...next })}
            errors={errors}
          />
          <ContactFields
            value={business}
            onChange={(next) => setBusiness({ ...business, ...next })}
            errors={errors}
          />
          <CancellationField
            enabled={business.cancellationEnabled}
            onChange={(cancellationEnabled) => setBusiness({ ...business, cancellationEnabled })}
          />
          <ExploreVisibilityField
            listed={business.listedInExplore}
            onChange={(listedInExplore) => setBusiness({ ...business, listedInExplore })}
          />
          <Button label="Guardar" block loading={busy} onPress={() => void save()} />
        </Card>
      ) : null}
      {business ? (
        <PricingSection
          businessId={business.id}
          focusRequested={target === 'precio'}
          onFocused={clearTarget}
        />
      ) : null}
      {business ? (
        <PaymentInfoSection
          businessId={business.id}
          focusRequested={target === 'cobro'}
          onFocused={clearTarget}
        />
      ) : null}
      {business ? <BusinessQrCard slug={business.slug} /> : null}
      {business ? (
        <PauseSection
          businessId={business.id}
          paused={business.pausedAt !== null}
          onChange={(paused) =>
            setBusiness({ ...business, pausedAt: paused ? new Date().toISOString() : null })
          }
        />
      ) : null}
    </Screen>
  );
}
