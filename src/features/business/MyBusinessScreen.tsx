import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text } from 'react-native';

import { useUserId } from '@/features/auth/AuthProvider';
import { SETUP_PARAM, setupTarget } from '@/features/readiness/readinessLogic';
import { getSupabase } from '@/lib/supabase/client';
import { PaymentInfoSection } from '@/features/payment/PaymentInfoSection';
import { PricingSection } from '@/features/pricing/PricingSection';
import { BusinessQrCard } from '@/features/publicBusiness/BusinessQrCard';
import { ServicesSection } from '@/features/services/ServicesSection';
import { TagsSection } from '@/features/tags/TagsSection';
import { BusinessWordSection } from '@/features/vocabulary/BusinessWordSection';
import { useOwnVocabulary } from '@/features/vocabulary/useOwnVocabulary';
import { phrase } from '@/features/vocabulary/vocabulary';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { EditModal } from '@/ui/EditModal';
import { SectionHeader } from '@/ui/SectionHeader';
import { Screen } from '@/ui/Screen';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { useToast } from '@/ui/toast/ToastProvider';

import { loadMyBusiness, updateBusiness, type Business } from './businessApi';
import {
  CancellationField,
  ContactFields,
  ExploreVisibilityField,
  NameField,
  RequiresValidationField,
} from './BusinessFields';
import { BusinessReadView, hasBusinessChanges } from './BusinessReadView';
import { LogoSection } from './LogoSection';
import { PauseSection } from './PauseSection';
import { validateBusinessProfile, type BusinessProfileErrors } from './validation';

/** "Mi comercio": edit the profile and the cancellation rule. The public link stays fixed. */
export function MyBusinessScreen() {
  const userId = useUserId();
  const { booker } = useOwnVocabulary();
  const showToast = useToast();
  const [business, setBusiness] = useState<Business | null>(null);
  const [failed, setFailed] = useState(false);
  const [errors, setErrors] = useState<BusinessProfileErrors>({});
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  // The edits made inside the modal; they reach `business` only when Aceptar saves them.
  const [draft, setDraft] = useState<Business | null>(null);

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

  function openEditor() {
    if (!business) return;
    setDraft(business);
    setErrors({});
    setEditing(true);
  }

  async function save() {
    if (!business || !draft) return;
    const found = validateBusinessProfile(draft);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setBusy(true);
    try {
      await updateBusiness(getSupabase(), business.id, draft);
      setBusiness({ ...business, ...draft });
      setEditing(false);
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
      <ScreenHeader
        title="Datos del comercio"
        subtitle={phrase('Lo que ven tus {word}.', booker, 2)}
      />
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
          <SectionHeader title="Datos" editLabel="Editar datos del comercio" onEdit={openEditor} />
          <BusinessReadView business={business} />
          {editing && draft ? (
            <EditModal
              title="Datos del comercio"
              busy={busy}
              dirty={hasBusinessChanges(business, draft)}
              onAccept={() => void save()}
              onCancel={() => setEditing(false)}
            >
              <NameField
                value={draft}
                onChange={(next) => setDraft({ ...draft, ...next })}
                errors={errors}
              />
              <ContactFields
                value={draft}
                onChange={(next) => setDraft({ ...draft, ...next })}
                errors={errors}
              />
              <CancellationField
                enabled={draft.cancellationEnabled}
                onChange={(cancellationEnabled) => setDraft({ ...draft, cancellationEnabled })}
              />
              <RequiresValidationField
                required={draft.requiresValidation}
                onChange={(requiresValidation) => setDraft({ ...draft, requiresValidation })}
              />
              <ExploreVisibilityField
                listed={draft.listedInExplore}
                onChange={(listedInExplore) => setDraft({ ...draft, listedInExplore })}
              />
            </EditModal>
          ) : null}
        </Card>
      ) : null}
      {business ? <TagsSection businessId={business.id} /> : null}
      {business ? (
        <>
          <BusinessWordSection businessId={business.id} kind="bookable" />
          <BusinessWordSection businessId={business.id} kind="booker" />
        </>
      ) : null}
      {business ? (
        <PricingSection
          businessId={business.id}
          focusRequested={target === 'precio'}
          onFocused={clearTarget}
        />
      ) : null}
      {business ? <ServicesSection businessId={business.id} /> : null}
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
