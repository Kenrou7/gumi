import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Text, View } from 'react-native';

import { BOOK_PARAM } from '@/features/auth/accessState';
import { useAuth, useUserId } from '@/features/auth/AuthProvider';
import { ClassViewToggle } from '@/features/classView/ClassViewToggle';
import { groupByDay } from '@/features/classView/dayGroups';
import { useViewMode } from '@/features/classView/viewMode';
import { useBusinessVocabularyBySlug } from '@/features/vocabulary/useBusinessVocabulary';
import { phrase } from '@/features/vocabulary/vocabulary';
import {
  createCreditPurchase,
  createPaymentRequest,
  loadMyPaymentRequests,
  paymentErrorMessage,
  type OpenPaymentRequest,
} from '@/features/checkout/checkoutApi';
import { BUY_PARAM, type PricedOption, type PurchasePlan } from '@/features/checkout/checkoutLogic';
import { BuyCreditsView } from '@/features/checkout/BuyCreditsView';
import { CheckoutView } from '@/features/checkout/CheckoutView';
import { PaymentView } from '@/features/checkout/PaymentView';
import { PendingPaymentNotice } from '@/features/checkout/PendingPaymentNotice';
import { PanelModal } from '@/features/schedule/PanelModal';
import { loadCheckoutPaymentInfo, type PaymentInfo } from '@/features/payment/paymentApi';
import { loadPublicPrices, type PriceOption } from '@/features/pricing/pricingApi';
import { PricesSection } from '@/features/pricing/PricesSection';
import { cheapestUnitPrice, fromPriceText } from '@/features/pricing/pricingLogic';
import { SetupNotice } from '@/features/readiness/SetupNotice';
import { PublicNavBar } from '@/features/shell/PublicNavBar';
import { queryKeys } from '@/lib/query/keys';
import { useInvalidateBookings } from '@/lib/query/useInvalidateBookings';
import { useLiveQuery } from '@/lib/query/useLiveQuery';
import { getSupabase } from '@/lib/supabase/client';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { EmptyState } from '@/ui/EmptyState';
import { PageMeta } from '@/ui/PageMeta';
import { Screen } from '@/ui/Screen';
import { useToast } from '@/ui/toast/ToastProvider';

import { cancelBooking, loadMyBookings } from '@/features/myBookings/bookingsApi';
import {
  cancelErrorMessage,
  confirmedBookingIds,
  splitBookings,
  type MyBooking,
} from '@/features/myBookings/bookingsLogic';

import { offerPushAfterBooking } from '@/features/push/pushPromptStore';

import { bookActionFor, pendingBookingOutcome } from './bookAction';
import { DataSharingNotice } from './DataSharingNotice';
import { rememberPendingBooking } from './pendingBusiness';
import {
  bookingErrorMessage,
  bookSession,
  loadMyCredits,
  loadPublicBusiness,
  loadPublicSchedule,
  PAUSED_BUSINESS,
  type PublicBusiness,
} from './publicApi';
import { BusinessHeader } from './BusinessHeader';
import { isNotAcceptingError, NotAcceptingNotice } from './NotAcceptingNotice';
import { BusinessMap } from './BusinessMap';
import { CreditsPill } from './CreditsPill';
import { loadBookingModeBySlug } from '@/features/bookingMode/bookingModeApi';
import type { BookingMode } from '@/features/bookingMode/bookingModeLogic';

import { SessionCard } from './SessionCard';
import { PublicCalendar } from './PublicCalendar';
import { MyUpcomingBookings } from './MyUpcomingBookings';
import { canBook, sessionStatus, withoutMyBookings, type PublicSession } from './weekView';

type Loaded =
  | { state: 'loading' }
  | { state: 'failed' }
  | { state: 'missing' }
  | { state: 'paused' }
  | {
      state: 'ready';
      business: PublicBusiness;
      sessions: PublicSession[];
      prices: PriceOption[];
      /** Valid credits of the signed-in student; null when not signed in as a student. */
      credits: number | null;
      /** Transfers the signed-in student still has to make here. */
      payments: OpenPaymentRequest[];
      /** Where to transfer, shown in the booking summary; null when the teacher has not set it up. */
      paymentInfo: PaymentInfo | null;
      /** My bookings here that still hold a spot, soonest first; empty when signed out. */
      myUpcoming: MyBooking[];
      /** With free hours, the list below is only the classes that stayed standing. */
      bookingMode: BookingMode;
    };

/** What the page shows: the class list, the booking summary, or how to pay a request. */
type View_ =
  { name: 'list' } | { name: 'checkout' } | { name: 'buy' } | { name: 'pay'; requestId: string };

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** Public page behind a business link/QR: the shop and its classes, visible without signing in. */
export function PublicBusinessScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    slug: string;
    [BOOK_PARAM]?: string;
    [BUY_PARAM]?: string;
  }>();
  return (
    <BusinessSchedule
      slug={firstParam(params.slug) ?? ''}
      top={<PublicNavBar />}
      openBuy={firstParam(params[BUY_PARAM]) === '1'}
      pendingSessionId={firstParam(params[BOOK_PARAM])}
      // Drop it from the URL so reloading the page doesn't try to book again.
      onPendingHandled={() => router.setParams({ [BOOK_PARAM]: undefined })}
    />
  );
}

type BusinessScheduleProps = {
  slug: string;
  top?: ReactNode;
  /** A class the person tried to book before signing in: book it as soon as the page loads. */
  pendingSessionId?: string;
  onPendingHandled?: () => void;
  /** Start on the "Comprar créditos" view instead of the class list. */
  openBuy?: boolean;
};

const VALIDATION_MESSAGE =
  'Pedimos tu lugar. Queda pendiente hasta que el comercio lo confirme; recién ahí se descuenta el crédito.';

const PENDING_MESSAGES = {
  alreadyBooked: 'Ya tenías un lugar en {esa/ese} {word}.',
  unavailable: '{La/El} {word} que elegiste ya no se puede reservar. Elegí otro horario.',
} as const;

/** The shop and its bookable classes; shared by the public link and the student's Clases tab. */
export function BusinessSchedule({
  slug,
  top,
  pendingSessionId,
  onPendingHandled,
  openBuy = false,
}: BusinessScheduleProps) {
  const router = useRouter();
  const showToast = useToast();
  const { access } = useAuth();
  const [classView, setClassView] = useViewMode('student', useUserId());
  const [bookingId, setBookingId] = useState<string | null>(null);
  // Shops with prices book several classes at once: ids picked so far, and the current view.
  const [basket, setBasket] = useState<string[]>([]);
  const [view, setView] = useState<View_>(openBuy ? { name: 'buy' } : { name: 'list' });
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  // The option picked in the price list: "Comprar créditos" opens with it chosen.
  const [buyOptionId, setBuyOptionId] = useState<string | null>(null);
  // The pending payment whose detail modal is open.
  const [detailId, setDetailId] = useState<string | null>(null);
  // The shop refused a new client (plan limit): explain it on the page.
  const [notAccepting, setNotAccepting] = useState(false);
  // A ref, not state: two taps in the same frame must not both start a booking.
  const booking = useRef(false);
  const pendingHandled = useRef(false);
  // A person signing in or out changes what "booked by me" means: reload with the new session.
  const identity = access.status;

  const userId = useUserId();
  const invalidateBookings = useInvalidateBookings();
  const vocabulary = useBusinessVocabularyBySlug(slug);

  async function fetchPage(): Promise<Loaded> {
    const client = getSupabase();
    const [business, sessions, prices, credits, payments, paymentInfo, myBookings, bookingMode] =
      await Promise.all([
        loadPublicBusiness(client, slug),
        loadPublicSchedule(client, slug),
        loadPublicPrices(client, slug),
        identity === 'ready' ? loadMyCredits(client, slug) : Promise.resolve(null),
        identity === 'ready' ? loadMyPaymentRequests(client, slug) : Promise.resolve([]),
        identity === 'ready' ? loadCheckoutPaymentInfo(client, slug) : Promise.resolve(null),
        identity === 'ready' ? loadMyBookings(client, slug) : Promise.resolve([]),
        loadBookingModeBySlug(client, slug),
      ]);
    if (business === PAUSED_BUSINESS) return { state: 'paused' };
    const now = new Date();
    const myUpcoming = splitBookings(myBookings, now).upcoming;
    return business
      ? {
          state: 'ready',
          business,
          sessions,
          prices,
          credits,
          payments,
          paymentInfo,
          myUpcoming,
          bookingMode,
        }
      : { state: 'missing' };
  }

  // Free spots and booking status move with what students and the teacher do: re-read on
  // coming back and every few seconds while the page is in view.
  const pageQuery = useLiveQuery({
    queryKey: queryKeys.publicPage(userId, slug),
    enabled: identity !== 'loading',
    queryFn: fetchPage,
  });
  const loaded: Loaded =
    pageQuery.data ?? (pageQuery.isError ? { state: 'failed' } : { state: 'loading' });
  /** After a booking action: this page and every other screen showing bookings re-read. */
  const refreshPage = async () => {
    await Promise.all([invalidateBookings(), pageQuery.refetch()]);
  };

  async function book(session: PublicSession) {
    const action = bookActionFor(access);
    if (action === 'wait' || (loaded.state === 'ready' && loaded.business.isStaff)) return;
    if (action === 'login' || action === 'onboarding' || action === 'reactivate') {
      // Sign-in / onboarding / reactivating bring them back here to finish this booking (see AuthGate).
      await rememberPendingBooking({ slug, sessionId: session.id });
      router.push(
        action === 'login' ? '/ingresar' : action === 'onboarding' ? '/bienvenida' : '/reactivar',
      );
      return;
    }
    if (loaded.state === 'ready' && loaded.prices.length > 0) {
      // With prices, "Reservar" adds the class to the summary; it is paid for all at once.
      setBasket((ids) =>
        ids.includes(session.id) ? ids.filter((id) => id !== session.id) : [...ids, session.id],
      );
      return;
    }
    if (booking.current) return;
    booking.current = true;
    setBookingId(session.id);
    try {
      await reserve(session);
    } finally {
      // The list may be stale after an error (e.g. the class just filled up): refresh quietly.
      await refreshPage();
      booking.current = false;
      setBookingId(null);
    }
  }

  // Back from signing in: finish the booking they started, once the page and session are ready.
  const pendingReady =
    pendingSessionId !== undefined && loaded.state === 'ready' && access.status === 'ready';
  useEffect(() => {
    if (!pendingReady || pendingHandled.current) return;
    if (pendingSessionId === undefined || loaded.state !== 'ready') return;
    pendingHandled.current = true;
    onPendingHandled?.();
    const outcome = pendingBookingOutcome(loaded.sessions, pendingSessionId, new Date());
    // Reacting once to the page being ready after sign-in (an external event): the booking
    // adds the class to the summary or starts the request, it isn't derived state.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (outcome.kind === 'book') void book(outcome.session);
    else showToast(phrase(PENDING_MESSAGES[outcome.kind], vocabulary.bookable), 'info');
    // Runs once, when everything it needs has loaded; `book` is recreated every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingReady]);

  async function undo(bookingIds: string[]) {
    try {
      for (const bookingId of bookingIds) await cancelBooking(getSupabase(), bookingId);
      showToast('Deshicimos tu reserva y te devolvimos el crédito.', 'success');
    } catch (error) {
      console.error('No se pudo deshacer la reserva', error);
      showToast(cancelErrorMessage(error), 'error');
    }
    await refreshPage();
  }

  async function reserve(session: PublicSession) {
    try {
      // Booking makes the student a member of the business too (see book_session).
      // Reaching here means the shop has no prices, so only a student with credits can book
      // (the database refuses the rest): it is always confirmed against a credit.
      const { bookingId, status } = await bookSession(getSupabase(), session.id);
      offerPushAfterBooking();
      if (status === 'pending') {
        showToast(VALIDATION_MESSAGE, 'success');
        return;
      }
      showToast('¡Reservado! Te descontamos 1 crédito.', 'success', {
        // A tap by mistake shouldn't cost a credit: it can be undone right away.
        label: 'Deshacer',
        onPress: () => void undo([bookingId]),
      });
    } catch (error) {
      console.error('No se pudo reservar', error);
      if (isNotAcceptingError(error)) setNotAccepting(true);
      showToast(bookingErrorMessage(error, vocabulary), 'error');
    }
  }

  /** The just-confirmed bookings for these classes; empty if they can't be looked up. */
  async function undoableBookingIds(selected: PublicSession[]): Promise<string[]> {
    try {
      const mine = await loadMyBookings(getSupabase(), slug);
      return confirmedBookingIds(
        mine,
        selected.map((s) => s.id),
      );
    } catch (error) {
      // Undo is a convenience: booking already went through, so just skip the button.
      console.error('No se pudo preparar "Deshacer"', error);
      return [];
    }
  }

  async function confirmCheckout(selected: PublicSession[], plan: PurchasePlan | null) {
    if (booking.current) return;
    booking.current = true;
    setCheckoutBusy(true);
    try {
      const result = await createPaymentRequest(
        getSupabase(),
        selected.map((s) => s.id),
        plan?.lines ?? [],
      );
      setBasket([]);
      offerPushAfterBooking();
      if (result.requestId) {
        setView({ name: 'pay', requestId: result.requestId });
      } else if (result.confirmed === 0) {
        // The shop validates every booking: nothing was charged yet.
        setView({ name: 'list' });
        showToast(VALIDATION_MESSAGE, 'success');
      } else {
        setView({ name: 'list' });
        const undoIds = await undoableBookingIds(selected);
        showToast(
          `¡Reservado! Te descontamos ${result.confirmed} ${result.confirmed === 1 ? 'crédito' : 'créditos'}.`,
          'success',
          undoIds.length > 0 ? { label: 'Deshacer', onPress: () => void undo(undoIds) } : undefined,
        );
      }
    } catch (error) {
      console.error('No se pudo reservar', error);
      if (isNotAcceptingError(error)) {
        setNotAccepting(true);
        setView({ name: 'list' });
      }
      showToast(
        paymentErrorMessage(error, bookingErrorMessage(error, vocabulary), vocabulary.bookable),
        'error',
      );
    } finally {
      // Credits, free spots and open payments changed (or the class just filled up): refresh.
      await refreshPage();
      booking.current = false;
      setCheckoutBusy(false);
    }
  }

  async function confirmPurchase(option: PricedOption) {
    if (booking.current) return;
    booking.current = true;
    setCheckoutBusy(true);
    try {
      const requestId = await createCreditPurchase(getSupabase(), slug, option.id);
      setView({ name: 'pay', requestId });
    } catch (error) {
      console.error('No se pudo armar la compra', error);
      showToast(
        paymentErrorMessage(
          error,
          'No pudimos armar la compra. Probá de nuevo.',
          vocabulary.bookable,
        ),
        'error',
      );
    } finally {
      await refreshPage();
      booking.current = false;
      setCheckoutBusy(false);
    }
  }

  if (loaded.state === 'loading') {
    return (
      <Screen top={top}>
        <Text className="text-center font-body text-body text-inkSoft">Cargando…</Text>
      </Screen>
    );
  }
  if (loaded.state === 'failed') {
    return (
      <Screen top={top}>
        <Card>
          <Text className="font-body text-body text-ink">No pudimos cargar este comercio.</Text>
          <Button label="Reintentar" variant="secondary" onPress={() => void pageQuery.refetch()} />
        </Card>
      </Screen>
    );
  }
  if (loaded.state === 'paused') {
    return (
      <Screen top={top}>
        <EmptyState
          title="Este comercio está pausado por ahora"
          body={`Por el momento no se pueden ver ni reservar ${vocabulary.bookable.plural} acá. Mientras tanto, mirá otros comercios.`}
          action={{ label: 'Explorar comercios', onPress: () => router.replace('/explorar') }}
        />
      </Screen>
    );
  }
  if (loaded.state === 'missing') {
    return (
      <Screen top={top}>
        <EmptyState
          title="No encontramos este comercio"
          body="Revisá que el link o el QR estén completos. Si sigue fallando, pedile uno nuevo al comercio."
          action={{ label: 'Ir al inicio', onPress: () => router.replace('/') }}
        />
      </Screen>
    );
  }

  const { business, sessions } = loaded;
  if (!business.bookingsOpen) {
    return (
      <Screen top={top}>
        <EmptyState
          title="Este comercio todavía no abrió las reservas"
          body={`${business.name} todavía no cargó sus precios y cómo cobrar. Volvé más adelante o mirá otros comercios.`}
          action={{ label: 'Explorar comercios', onPress: () => router.replace('/explorar') }}
        />
      </Screen>
    );
  }
  const now = new Date();
  const days = groupByDay(sessions, now);
  const freeHours = loaded.bookingMode === 'free';
  const preview = business.isStaff;
  const hasPrices = loaded.prices.length > 0;
  // A class that filled up or started while it sat in the summary drops out of it.
  const selected = sessions
    .filter((s) => basket.includes(s.id) && canBook(sessionStatus(s, now)))
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const selectedIds = new Set(selected.map((s) => s.id));
  const hasPendingPurchase = loaded.payments.some((p) => p.classes.length === 0);
  // Students (not the teacher previewing) buy when the shop has prices; one pending purchase at a time.
  const canBuy = loaded.credits !== null && !preview && hasPrices && !hasPendingPurchase;
  const unitPrice = cheapestUnitPrice(loaded.prices);
  const detailPayment = loaded.payments.find((p) => p.requestId === detailId);
  const openPayment =
    view.name === 'pay' ? loaded.payments.find((p) => p.requestId === view.requestId) : undefined;

  if (view.name === 'checkout' && selected.length > 0) {
    return (
      <CheckoutView
        frame={({ children, footer }) => (
          <Screen top={top} view="checkout" footer={footer}>
            {children}
          </Screen>
        )}
        classes={selected.map((s) => ({ title: s.title, startsAt: s.startsAt }))}
        credits={loaded.credits ?? 0}
        options={loaded.prices}
        paymentInfo={loaded.paymentInfo}
        word={vocabulary.bookable}
        busy={checkoutBusy}
        onConfirm={(plan) => void confirmCheckout(selected, plan)}
        onBack={() => setView({ name: 'list' })}
      />
    );
  }
  if (view.name === 'buy' && canBuy) {
    return (
      <BuyCreditsView
        frame={({ children, footer }) => (
          <Screen top={top} view="buy" footer={footer}>
            {children}
          </Screen>
        )}
        credits={loaded.credits ?? 0}
        options={loaded.prices}
        paymentInfo={loaded.paymentInfo}
        word={vocabulary.bookable}
        busy={checkoutBusy}
        initialId={buyOptionId}
        onConfirm={(option) => void confirmPurchase(option)}
        onBack={() => setView({ name: 'list' })}
      />
    );
  }
  if (openPayment) {
    return (
      <Screen top={top} view="pay">
        <PaymentView
          request={openPayment}
          word={vocabulary.bookable}
          onBack={() => setView({ name: 'list' })}
        />
      </Screen>
    );
  }

  return (
    <Screen
      top={top}
      view="list"
      rememberScroll
      footer={
        selected.length > 0 ? (
          <View className="flex-row flex-wrap items-center justify-between gap-3">
            <Text accessibilityLiveRegion="polite" className="font-bodyBold text-body text-ink">
              {phrase('{n} {word} elegid{a/o}', vocabulary.bookable, selected.length)}
            </Text>
            <Button label="Revisar mi reserva" onPress={() => setView({ name: 'checkout' })} />
          </View>
        ) : undefined
      }
    >
      <PageMeta
        title={`${business.name} · Gumi`}
        description={`Mirá los horarios de ${business.name} y reservá tu lugar.`}
      />
      <BusinessHeader
        slug={slug}
        business={business}
        preview={preview}
        fromPrice={unitPrice ? fromPriceText(unitPrice, vocabulary.bookable) : null}
      />
      {notAccepting ? (
        <NotAcceptingNotice
          bookers={vocabulary.booker.plural}
          contactPhone={business.contactPhone}
        />
      ) : null}
      {preview ? <SetupNotice /> : null}
      {preview ? (
        <Card tone="highlight">
          <Text accessibilityRole="header" className="font-bodyBold text-lead text-ink">
            Así te ven tus {vocabulary.booker.plural}
          </Text>
          <Text className="font-body text-caption text-inkSoft">
            Esta es la página de tu comercio. Vos no reservás acá: anotá a tus{' '}
            {vocabulary.booker.plural} desde la agenda.
          </Text>
        </Card>
      ) : null}
      {loaded.credits !== null && !preview ? <CreditsPill credits={loaded.credits} /> : null}
      {(preview ? [] : loaded.payments).map((payment) => (
        <PendingPaymentNotice
          key={payment.requestId}
          request={payment}
          word={vocabulary.bookable}
          onShowDetail={() => setDetailId(payment.requestId)}
        />
      ))}
      {detailPayment ? (
        <PanelModal onClose={() => setDetailId(null)}>
          <PaymentView
            request={detailPayment}
            word={vocabulary.bookable}
            inModal
            onBack={() => setDetailId(null)}
          />
        </PanelModal>
      ) : null}
      {preview ? null : (
        <MyUpcomingBookings
          bookings={loaded.myUpcoming}
          now={now}
          heading={phrase('Tus próxim{a/o} {word}', vocabulary.bookable, 2)}
          onCancelled={refreshPage}
        />
      )}
      {freeHours && days.length === 0 ? null : (
        <Text accessibilityRole="header" className="font-heading text-title text-ink">
          {freeHours
            ? phrase('{Word} que siguen en pie', vocabulary.bookable, 2)
            : 'Próximos horarios'}
        </Text>
      )}
      {freeHours && days.length === 0 ? null : days.length === 0 ? (
        <EmptyState
          title={phrase('Todavía no hay {word} cargad{a/o}', vocabulary.bookable, 2)}
          body="Cuando el comercio publique los horarios, los vas a ver acá."
        />
      ) : (
        <ClassViewToggle value={classView} onChange={setClassView} />
      )}
      {days.length > 0 && classView === 'calendar' ? (
        <PublicCalendar
          sessions={sessions}
          now={now}
          busyId={bookingId}
          selectedIds={selectedIds}
          preview={preview}
          word={vocabulary.bookable}
          business={{ name: business.name, slug }}
          onBook={(session) => void book(session)}
        />
      ) : null}
      {days.length > 0 && classView === 'list'
        ? groupByDay(withoutMyBookings(sessions), now).map((day) => (
            <Card key={day.key}>
              <Text accessibilityRole="header" className="font-bodyBold text-lead text-ink">
                {day.heading}
              </Text>
              <View className="gap-4">
                {day.sessions.map((session) => (
                  <SessionCard
                    key={session.id}
                    session={session}
                    now={now}
                    busy={bookingId === session.id}
                    selected={selectedIds.has(session.id)}
                    preview={preview}
                    word={vocabulary.bookable}
                    onBook={() => void book(session)}
                  />
                ))}
              </View>
            </Card>
          ))
        : null}
      {/* Shops with prices show it in the booking summary; without prices, "Reservar" confirms. */}
      {!preview && !hasPrices && days.length > 0 ? <DataSharingNotice /> : null}
      {hasPrices ? (
        <PricesSection
          prices={loaded.prices}
          word={vocabulary.bookable}
          onBuy={
            canBuy
              ? (optionId) => {
                  setBuyOptionId(optionId);
                  setView({ name: 'buy' });
                }
              : null
          }
        />
      ) : null}
      <BusinessMap slug={slug} business={business} />
    </Screen>
  );
}
