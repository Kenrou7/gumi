import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text } from 'react-native';

import { useUserId } from '@/features/auth/AuthProvider';
import { PlanSection } from '@/features/plans/PlanSection';
import { SETUP_PARAM, setupTarget } from '@/features/readiness/readinessLogic';
import { getSupabase } from '@/lib/supabase/client';
import { PaymentInfoSection } from '@/features/payment/PaymentInfoSection';
import { PricingSection } from '@/features/pricing/PricingSection';
import { BusinessLinkAndQr } from '@/features/publicBusiness/BusinessLinkAndQr';
import { BookingModeSection } from '@/features/bookingMode/BookingModeSection';
import { useFreeHoursEnabled } from '@/features/bookingMode/useFreeHoursEnabled';
import { AvailabilitySection } from '@/features/availability/AvailabilitySection';
import { ServicesSection } from '@/features/services/ServicesSection';
import { TagsSection } from '@/features/tags/TagsSection';
import { BusinessWordsSection } from '@/features/vocabulary/BusinessWordsSection';
import { useOwnVocabulary } from '@/features/vocabulary/useOwnVocabulary';
import { phrase } from '@/features/vocabulary/vocabulary';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Screen } from '@/ui/Screen';
import { ScreenHeader } from '@/ui/ScreenHeader';

import { loadMyBusiness, type Business } from './businessApi';
import {
  CancellationField,
  ContactFields,
  ExploreVisibilityField,
  NameField,
  RequiresValidationField,
} from './BusinessFields';
import { BusinessGroupSection } from './BusinessGroupSection';
import {
  BOOKING_RULE_KEYS,
  BookingRulesReadView,
  DISCOVERY_KEYS,
  DiscoveryReadView,
  PROFILE_KEYS,
  ProfileReadView,
} from './BusinessReadView';
import { DefaultCapacitySection } from './DefaultCapacitySection';
import { LogoSection } from './LogoSection';
import { PauseSection } from './PauseSection';

/**
 * "Mi comercio", grouped by what the owner is asking: how clients see them, how they are found,
 * what they offer, the booking rules, how they get paid. Each group has its own pencil and modal.
 */
export function MyBusinessScreen() {
  const userId = useUserId();
  const { booker } = useOwnVocabulary();
  const freeHoursEnabled = useFreeHoursEnabled();
  const [business, setBusiness] = useState<Business | null>(null);
  const [failed, setFailed] = useState(false);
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

  return (
    <Screen>
      <ScreenHeader
        title="Datos del comercio"
        subtitle="Cómo te ven, cómo te encuentran y cómo trabajás."
      />
      {failed ? (
        <Card>
          <Text className="font-body text-body text-ink">No pudimos cargar tu comercio.</Text>
          <Button label="Reintentar" variant="secondary" onPress={() => setAttempt(attempt + 1)} />
        </Card>
      ) : null}
      {business ? (
        <>
          <Card>
            <LogoSection
              businessId={business.id}
              name={business.name}
              slug={business.slug}
              path={business.logoPath}
              onChange={(logoPath) => setBusiness({ ...business, logoPath })}
            />
            <Button
              label="Ver mi página"
              variant="secondary"
              accessibilityHint="Abre tu página como la ve un cliente"
              onPress={() => router.push(`/${business.slug}` as Href)}
            />
          </Card>
          <PlanSection businessId={business.id} />
          <BusinessGroupSection
            business={business}
            onSaved={setBusiness}
            title={phrase('Lo que ven tus {word}', booker, 2)}
            editLabel="Editar datos del comercio"
            modalTitle="Datos del comercio"
            keys={PROFILE_KEYS}
            read={<ProfileReadView business={business} />}
            fields={(draft, setDraft, errors) => (
              <>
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
              </>
            )}
          />
          <TagsSection businessId={business.id} />
          <BusinessGroupSection
            business={business}
            onSaved={setBusiness}
            title="Cómo te encuentran"
            editLabel="Editar si aparecés en Explorar"
            modalTitle="Cómo te encuentran"
            keys={DISCOVERY_KEYS}
            read={
              <>
                <DiscoveryReadView business={business} />
                <BusinessLinkAndQr slug={business.slug} name={business.name} />
              </>
            }
            fields={(draft, setDraft) => (
              <ExploreVisibilityField
                listed={draft.listedInExplore}
                onChange={(listedInExplore) => setDraft({ ...draft, listedInExplore })}
              />
            )}
          />
          {freeHoursEnabled || business.bookingMode === 'free' ? (
            <BookingModeSection
              businessId={business.id}
              mode={business.bookingMode}
              freeHoursEnabled={freeHoursEnabled}
              onChanged={(bookingMode) => setBusiness({ ...business, bookingMode })}
            />
          ) : null}
          {business.bookingMode === 'fixed' ? (
            <Card>
              <Text accessibilityRole="header" className="font-heading text-title text-ink">
                Agenda de horarios
              </Text>
              <Text className="font-body text-body text-inkSoft">
                Los días y horas en que se pueden reservar. Se gestionan desde la Agenda.
              </Text>
              <Button
                label="Agregar horario"
                icon="add"
                variant="secondary"
                accessibilityHint="Abre la Agenda con el formulario para cargar un horario"
                onPress={() => router.push(`/comercio?${SETUP_PARAM}=horario` as Href)}
              />
            </Card>
          ) : (
            <>
              <ServicesSection businessId={business.id} />
              <AvailabilitySection businessId={business.id} />
            </>
          )}
          <PricingSection
            businessId={business.id}
            focusRequested={target === 'precio'}
            onFocused={clearTarget}
          />
          <BusinessGroupSection
            business={business}
            onSaved={setBusiness}
            title="Reglas de reserva"
            editLabel="Editar reglas de reserva"
            modalTitle="Reglas de reserva"
            keys={BOOKING_RULE_KEYS}
            read={<BookingRulesReadView business={business} />}
            fields={(draft, setDraft) => (
              <>
                <CancellationField
                  enabled={draft.cancellationEnabled}
                  onChange={(cancellationEnabled) => setDraft({ ...draft, cancellationEnabled })}
                />
                <RequiresValidationField
                  required={draft.requiresValidation}
                  onChange={(requiresValidation) => setDraft({ ...draft, requiresValidation })}
                />
              </>
            )}
          />
          {business.bookingMode === 'fixed' ? (
            <DefaultCapacitySection businessId={business.id} />
          ) : null}
          <PaymentInfoSection
            businessId={business.id}
            focusRequested={target === 'cobro'}
            onFocused={clearTarget}
          />
          <BusinessWordsSection businessId={business.id} />
          <PauseSection
            businessId={business.id}
            paused={business.pausedAt !== null}
            onChange={(paused) =>
              setBusiness({ ...business, pausedAt: paused ? new Date().toISOString() : null })
            }
          />
        </>
      ) : null}
    </Screen>
  );
}
