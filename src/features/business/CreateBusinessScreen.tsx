import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { businessUrl } from '@/config/links';
import { acceptHealthPledge } from '@/features/auth/authApi';
import { useAuth, useUserId } from '@/features/auth/AuthProvider';
import { HealthPledgeConsent } from '@/features/legal/HealthPledgeConsent';
import { BookingModeCards } from '@/features/bookingMode/BookingModeCards';
import { DEFAULT_BOOKING_MODE, type BookingMode } from '@/features/bookingMode/bookingModeLogic';
import { useFreeHoursEnabled } from '@/features/bookingMode/useFreeHoursEnabled';
import { TrialOfferModal } from '@/features/plans/TrialOfferModal';
import { usePlansEnabled } from '@/features/plans/usePlansEnabled';
import { DEFAULT_BOOKER, phrase } from '@/features/vocabulary/vocabulary';
import { getSupabase } from '@/lib/supabase/client';
import { Button } from '@/ui/Button';
import { PanelModal } from '@/features/schedule/PanelModal';
import { Card } from '@/ui/Card';
import { IconButton } from '@/ui/IconButton';
import { Screen } from '@/ui/Screen';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { TextField } from '@/ui/TextField';
import { useToast } from '@/ui/toast/ToastProvider';

import { createBusiness, isSlugAvailable } from './businessApi';
import { CancellationField, ContactFields, NameField, SwitchRow } from './BusinessFields';
import {
  cleanSlugInput,
  slugFormatMessage,
  slugSuggestion,
  slugify,
  validateBusinessProfile,
  validateSlug,
  type BusinessProfileErrors,
  type BusinessProfileInput,
} from './validation';

type Step = 0 | 1 | 2;
const STEP_TITLES = ['Tu comercio', 'Cómo te encuentran', 'Cómo reservan'] as const;
const EMPTY: BusinessProfileInput = {
  name: '',
  address: '',
  location: null,
  contactPhone: '',
  description: '',
};

/** Three short steps: name + public link, contact data, cancellation rule. */
export function CreateBusinessScreen() {
  const { refresh } = useAuth();
  const userId = useUserId();
  const router = useRouter();
  const showToast = useToast();
  const [step, setStep] = useState<Step>(0);
  const [profile, setProfile] = useState(EMPTY);
  // While on, the link follows the name; editing the link by hand turns it off.
  const [autoSlug, setAutoSlug] = useState(true);
  const [typedSlug, setTypedSlug] = useState('');
  const [cancellationEnabled, setCancellationEnabled] = useState(true);
  const [bookingMode, setBookingMode] = useState<BookingMode>(DEFAULT_BOOKING_MODE);
  // Off: the format is not asked and the shop starts with fixed hours (the database also checks).
  const freeHoursEnabled = useFreeHoursEnabled();
  const plansEnabled = usePlansEnabled();
  const [trialOfferFor, setTrialOfferFor] = useState<string | null>(null);
  const [errors, setErrors] = useState<BusinessProfileErrors>({});
  const [slugError, setSlugError] = useState<string | undefined>();
  const [pledged, setPledged] = useState(false);
  const [pledgeError, setPledgeError] = useState(false);
  const [busy, setBusy] = useState(false);
  // The cleaned-up link offered when the typed one has a bad format; asked before it replaces anything.
  const [suggestion, setSuggestion] = useState<string | null>(null);
  const slug = autoSlug ? slugify(profile.name) : typedSlug;
  const finalSlug = slugify(slug);

  function typeSlug(text: string) {
    setAutoSlug(false);
    setSuggestion(null);
    setSlugError(undefined);
    setTypedSlug(cleanSlugInput(text));
  }

  /** Leaving the field only flags a bad format: the person's text is never rewritten behind their back. */
  function flagSlugFormat() {
    const suggested = autoSlug ? null : slugSuggestion(typedSlug);
    setSlugError(suggested ? slugFormatMessage(suggested) : undefined);
  }

  /** Agreeing to the suggestion is agreeing to go on: it is checked and the step advances. */
  async function acceptSuggestion() {
    const accepted = suggestion;
    setSuggestion(null);
    setSlugError(undefined);
    if (!accepted) return;
    setTypedSlug(accepted);
    await advance(() => checkFirstStep(accepted));
  }

  function toggleAutoSlug(on: boolean) {
    // Turning it off keeps the current link as the starting point to edit.
    if (!on) setTypedSlug(slug);
    setAutoSlug(on);
  }

  async function checkFirstStep(candidate: string = slug): Promise<boolean> {
    const found = validateBusinessProfile({ ...EMPTY, name: profile.name });
    setErrors(found);
    const checked = slugify(candidate);
    const suggested = autoSlug ? null : slugSuggestion(candidate);
    if (suggested) {
      setSlugError(undefined); // the confirmation below says it; no need to say it twice
      setSuggestion(suggested);
      return false;
    }
    const format = validateSlug(checked);
    setSlugError(format ?? undefined);
    if (found.name || format) return false;
    if (!(await isSlugAvailable(getSupabase(), checked))) {
      setSlugError('Ese link ya está en uso. Probá con otro.');
      return false;
    }
    return true;
  }

  function checkSecondStep(): boolean {
    const found = validateBusinessProfile(profile);
    setErrors(found);
    return Object.keys(found).length === 0;
  }

  function next() {
    return advance(() => (step === 0 ? checkFirstStep() : Promise.resolve(checkSecondStep())));
  }

  async function advance(check: () => Promise<boolean>) {
    setBusy(true);
    try {
      if (await check()) setStep((step + 1) as Step);
    } catch (error) {
      console.error('No se pudo validar el link', error);
      showToast('No pudimos verificar el link. Probá de nuevo.', 'error');
    } finally {
      setBusy(false);
    }
  }

  /** Arriving from sign-up there is no screen behind: "Ahora no" lands on the student home. */
  function leave() {
    if (router.canGoBack()) router.back();
    else router.replace('/alumno');
  }

  async function create() {
    setPledgeError(!pledged);
    if (!pledged || !userId) return;
    setBusy(true);
    try {
      // First the pledge: if the business fails to save, nothing else is left half done, and an
      // owner without a pledge is asked for it on their next sign-in.
      await acceptHealthPledge(getSupabase(), userId);
      const businessId = await createBusiness(getSupabase(), {
        ...profile,
        slug: finalSlug,
        cancellationEnabled,
        bookingMode: freeHoursEnabled ? bookingMode : DEFAULT_BOOKING_MODE,
      });
      if (plansEnabled) {
        // The trial is offered once, right here; the gate moves them on when they answer.
        setTrialOfferFor(businessId);
        setBusy(false);
        return;
      }
      await refresh(); // the person is now a teacher: the gate moves them to their area
    } catch (error) {
      console.error('No se pudo crear el comercio', error);
      showToast('No pudimos crear tu comercio. Probá de nuevo.', 'error');
      setBusy(false);
    }
  }

  return (
    <Screen>
      <ScreenHeader
        title="Creá tu comercio"
        subtitle={`Paso ${step + 1} de 3 · ${STEP_TITLES[step]}`}
      />
      <Card>
        {step === 0 ? (
          <>
            <NameField value={profile} onChange={setProfile} errors={errors} />
            <TextField
              label="Tu link"
              hint={
                slugError
                  ? undefined
                  : `${businessUrl(slug || '…').replace(/^https?:\/\//, '')} · lo comparten tus ${DEFAULT_BOOKER.plural}.`
              }
              value={slug}
              onChangeText={typeSlug}
              onBlur={flagSlugFormat}
              error={slugError}
              autoCapitalize="none"
              autoCorrect={false}
            />
            <SwitchRow
              title="Armar el link a partir del nombre"
              detail={
                autoSlug
                  ? 'El link cambia si cambiás el nombre.'
                  : 'Prendelo para generar el link de nuevo desde el nombre.'
              }
              accessibilityLabel="Armar el link a partir del nombre"
              value={autoSlug}
              onChange={toggleAutoSlug}
            />
          </>
        ) : null}
        {step === 1 ? (
          <ContactFields value={profile} onChange={setProfile} errors={errors} />
        ) : null}
        {step === 2 ? (
          <>
            {freeHoursEnabled ? (
              <>
                <Text accessibilityRole="header" className="font-heading text-title text-ink">
                  {phrase('¿Cómo reservan tus {word}?', DEFAULT_BOOKER, 2)}
                </Text>
                <BookingModeCards
                  value={bookingMode}
                  onChange={setBookingMode}
                  booker={DEFAULT_BOOKER}
                />
              </>
            ) : null}
            <CancellationField enabled={cancellationEnabled} onChange={setCancellationEnabled} />
            <HealthPledgeConsent
              checked={pledged}
              onChange={setPledged}
              error={pledgeError ? 'Para crear tu comercio tenés que confirmarlo.' : undefined}
            />
            <Text className="font-body text-caption text-inkSoft">
              Empezás en el plan Gratis. Podés cambiar todo esto después, en Comercio.
            </Text>
          </>
        ) : null}
        <View className="flex-row-reverse flex-wrap gap-3 self-stretch">
          {step < 2 ? (
            <Button label="Siguiente" loading={busy} onPress={() => void next()} />
          ) : (
            <Button label="Crear comercio" loading={busy} onPress={() => void create()} />
          )}
          {step > 0 ? (
            <Button
              label="Atrás"
              variant="ghost"
              disabled={busy}
              onPress={() => setStep((step - 1) as Step)}
            />
          ) : (
            <Button label="Ahora no" variant="ghost" disabled={busy} onPress={leave} />
          )}
        </View>
      </Card>
      {trialOfferFor ? (
        <TrialOfferModal
          businessId={trialOfferFor}
          onStarted={() => undefined}
          onClose={() => {
            setTrialOfferFor(null);
            void refresh();
          }}
        />
      ) : null}
      {suggestion ? (
        <PanelModal onClose={() => setSuggestion(null)}>
          <View className="flex-row items-center justify-between gap-2">
            <Text accessibilityRole="header" className="flex-1 font-heading text-title text-ink">
              Revisá tu link
            </Text>
            <IconButton icon="close" label="Cerrar" onPress={() => setSuggestion(null)} />
          </View>
          <Text className="font-body text-body text-ink">
            {`Tu link tiene un formato inválido. Te sugerimos ${suggestion}. ¿Estás de acuerdo?`}
          </Text>
          <View className="flex-row flex-wrap gap-2">
            <Button label={`Sí, usar ${suggestion}`} onPress={acceptSuggestion} />
            <Button label="No, lo corrijo yo" variant="ghost" onPress={() => setSuggestion(null)} />
          </View>
        </PanelModal>
      ) : null}
    </Screen>
  );
}
