import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { useColors } from '@/design/ThemeProvider';
import { FilterChips } from '@/features/explore/FilterChips';
import { NearbyPrompt } from '@/features/nearby/NearbyPrompt';
import { distanceLabel } from '@/features/nearby/nearbyLogic';
import { useUserLocation } from '@/features/nearby/userLocation';
import { PanelModal } from '@/features/schedule/PanelModal';
import { TagFilter } from '@/features/tags/TagFilter';
import { filterByTag, tagsInUse } from '@/features/tags/tagLogic';
import { BUY_PARAM } from '@/features/checkout/checkoutLogic';
import { formatSessionStart } from '@/features/schedule/scheduleLogic';
import { useUserId } from '@/features/auth/AuthProvider';
import { queryKeys } from '@/lib/query/keys';
import { useInvalidateBookings } from '@/lib/query/useInvalidateBookings';
import { useLiveQuery } from '@/lib/query/useLiveQuery';
import { getSupabase } from '@/lib/supabase/client';
import { BusinessLogo } from '@/ui/BusinessLogo';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { EmptyState } from '@/ui/EmptyState';
import { IconButton } from '@/ui/IconButton';
import { MenuRow } from '@/ui/MenuRow';
import { ModalHeader } from '@/ui/ModalHeader';
import { TextLink } from '@/ui/TextLink';
import { useToast } from '@/ui/toast/ToastProvider';

import { leaveBusiness, loadCreditHistory, loadMyBusinesses } from './myBusinessesApi';
import {
  creditsLabel,
  deltaText,
  entryLabel,
  expiryLabel,
  filterMyBusinesses,
  leaveWarning,
  showBuyLink,
  type CreditEntry,
  type MyBusiness,
} from './myBusinessesLogic';
import {
  SORT_FIELDS,
  defaultDirection,
  directionLabel,
  sortMyBusinesses,
  toggleDirection,
  useMyBusinessesSort,
} from './myBusinessesSort';

type IconName = keyof typeof Ionicons.glyphMap;

function HistoryList({ slug }: { slug: string }) {
  const userId = useUserId() ?? '';
  const history = useLiveQuery({
    queryKey: queryKeys.creditHistory(userId, slug),
    enabled: userId !== '',
    queryFn: () => loadCreditHistory(getSupabase(), slug),
  });
  const entries: CreditEntry[] | null = history.data ?? null;
  const failed = history.isError && entries === null;

  if (failed) {
    return <Text className="font-body text-caption text-ink">No pudimos cargar el historial.</Text>;
  }
  if (entries === null) return null;
  if (entries.length === 0) {
    return <Text className="font-body text-caption text-inkSoft">Todavía no hay movimientos.</Text>;
  }
  return (
    <View className="gap-2">
      {entries.map((entry) => (
        <View
          key={entry.entryId}
          className="flex-row items-start justify-between gap-3 border-b border-hairline pb-2"
        >
          <View className="flex-1">
            <Text className="font-body text-small text-ink">{entryLabel(entry)}</Text>
            <Text className="font-body text-caption text-inkSoft">
              {formatSessionStart(entry.createdAt)}
            </Text>
          </View>
          <Text
            accessibilityLabel={`${entry.delta > 0 ? 'Suma' : 'Resta'} ${Math.abs(entry.delta)}`}
            className="font-bodyBold text-small text-ink"
          >
            {deltaText(entry.delta)}
          </Text>
        </View>
      ))}
    </View>
  );
}

/** Credits and expiry as one text, so the number never gets cut: "3 créditos · vencen el 10/1". */
function creditsLine(business: MyBusiness): string {
  const expiry = expiryLabel(business.nextExpiry, business.credits);
  const credits = creditsLabel(business.credits);
  return expiry ? `${credits} · ${expiry.toLowerCase()}` : credits;
}

function CaptionPart({ icon, text }: { icon: IconName; text: string }) {
  const colors = useColors();
  return (
    // react-native-web Views don't shrink by default: without `shrink max-w-full` a long address
    // keeps its one-line width and spills out of the card.
    <View className="max-w-full shrink flex-row items-center gap-1">
      <Ionicons aria-hidden name={icon} size={14} color={colors.inkSoft} />
      <Text className="min-w-0 shrink font-body text-caption text-inkSoft">{text}</Text>
    </View>
  );
}

function HistorySheet({ business, onClose }: { business: MyBusiness; onClose: () => void }) {
  return (
    <PanelModal onClose={onClose}>
      <ModalHeader title={`Movimientos de ${business.name}`} onClose={onClose} />
      <HistoryList slug={business.slug} />
    </PanelModal>
  );
}

type LeaveSheetProps = {
  business: MyBusiness;
  busy: boolean;
  onConfirm: () => void;
  onClose: () => void;
};

function LeaveSheet({ business, busy, onConfirm, onClose }: LeaveSheetProps) {
  return (
    <PanelModal onClose={onClose}>
      <Text accessibilityRole="header" className="font-bodyBold text-lead text-ink">
        ¿Dejar {business.name}?
      </Text>
      <Text className="font-body text-body text-ink">{leaveWarning(business)}</Text>
      <View className="flex-row flex-wrap gap-2">
        <Button label="Sí, dejar" loading={busy} onPress={onConfirm} />
        <Button label="No, quedarme" variant="ghost" disabled={busy} onPress={onClose} />
      </View>
    </PanelModal>
  );
}

type Sheet = 'menu' | 'history' | 'leave' | null;
type BusinessCardProps = {
  business: MyBusiness;
  /** "a 1,2 km", or null when the position or the shop's point is unknown. */
  distance: string | null;
  onLeft: () => Promise<void>;
};

/** Two lines: logo, name and "⋮" on top; address, credits and (when low) "Comprar" below. */
function BusinessCard({ business, distance, onLeft }: BusinessCardProps) {
  const router = useRouter();
  const showToast = useToast();
  const [sheet, setSheet] = useState<Sheet>(null);
  const [busy, setBusy] = useState(false);
  const buyHref = `/${business.slug}?${BUY_PARAM}=1` as const;

  async function leave() {
    setBusy(true);
    try {
      await leaveBusiness(getSupabase(), business.slug);
      showToast(`Dejaste ${business.name}.`, 'success');
      await onLeft();
    } catch (cause) {
      console.error('No se pudo dejar el comercio', cause);
      showToast('No pudimos dejar el comercio. Probá de nuevo.', 'error');
      setBusy(false);
    }
  }

  const choose = (next: () => void) => () => {
    setSheet(null);
    next();
  };

  return (
    <Card>
      <View className="flex-row items-center gap-3">
        <Pressable
          accessibilityRole="link"
          accessibilityHint="Abre la página del comercio"
          onPress={() => router.push(`/${business.slug}`)}
          className="min-h-touch shrink grow flex-row items-center gap-3 rounded-card active:bg-sunken"
        >
          <BusinessLogo
            name={business.name}
            slug={business.slug}
            path={business.logoPath}
            size={48}
          />
          <Text className="shrink font-heading text-lead text-ink">{business.name}</Text>
        </Pressable>
        <IconButton
          icon="ellipsis-vertical"
          label={`Más opciones de ${business.name}`}
          onPress={() => setSheet('menu')}
        />
      </View>
      <View className="flex-row flex-wrap items-center gap-x-3 gap-y-1">
        {business.address ? <CaptionPart icon="location-outline" text={business.address} /> : null}
        {distance ? <CaptionPart icon="navigate-outline" text={distance} /> : null}
        <CaptionPart icon="ticket-outline" text={creditsLine(business)} />
        {showBuyLink(business) ? <TextLink standalone label="Comprar" href={buyHref} /> : null}
      </View>

      {sheet === 'menu' ? (
        <PanelModal onClose={() => setSheet(null)}>
          <Text accessibilityRole="header" className="font-bodyBold text-lead text-ink">
            {business.name}
          </Text>
          {business.hasPrices ? (
            <MenuRow
              icon="card-outline"
              label="Comprar créditos"
              onPress={choose(() => router.push(buyHref))}
            />
          ) : null}
          <MenuRow
            icon="receipt-outline"
            label="Ver movimientos"
            onPress={choose(() => setSheet('history'))}
          />
          <MenuRow
            icon="exit-outline"
            label="Dejar este comercio"
            onPress={choose(() => setSheet('leave'))}
          />
        </PanelModal>
      ) : null}
      {sheet === 'history' ? (
        <HistorySheet business={business} onClose={() => setSheet(null)} />
      ) : null}
      {sheet === 'leave' ? (
        <LeaveSheet
          business={business}
          busy={busy}
          onConfirm={() => void leave()}
          onClose={() => setSheet(null)}
        />
      ) : null}
    </Card>
  );
}

/** Explorar's "Mis comercios" filter: shops the student attends, credits, movements and leaving. */
export function MyBusinessesList({ query, onSeeAll }: { query: string; onSeeAll?: () => void }) {
  const userId = useUserId() ?? '';
  const [sort, setSort] = useMyBusinessesSort();
  const [tag, setTag] = useState('');
  const { location: origin, request: requestLocation } = useUserLocation();
  const list = useLiveQuery({
    queryKey: queryKeys.myBusinesses(userId),
    enabled: userId !== '',
    queryFn: () => loadMyBusinesses(getSupabase()),
  });
  const invalidateBookings = useInvalidateBookings();
  const businesses: MyBusiness[] | null = list.data ?? null;
  // A failed refresh keeps showing what was already loaded.
  const failed = list.isError && businesses === null;

  if (failed) {
    return (
      <Card>
        <Text className="font-body text-body text-ink">No pudimos cargar tus comercios.</Text>
        <Button label="Reintentar" variant="secondary" onPress={() => void list.refetch()} />
      </Card>
    );
  }
  if (!businesses) {
    return <Text className="text-center font-body text-body text-inkSoft">Buscando…</Text>;
  }
  const tagOptions = tagsInUse(businesses);
  const activeTag = tagOptions.includes(tag) ? tag : '';
  const shown = sortMyBusinesses(
    filterByTag(filterMyBusinesses(businesses, query), activeTag),
    sort,
    origin,
  );
  if (shown.length === 0 && activeTag === '') {
    return query.trim() === '' ? (
      <EmptyState
        title="Todavía no tenés comercios"
        body="Cuando hagas tu primera reserva, el comercio aparece acá con tus créditos."
        action={onSeeAll ? { label: 'Ver todos', onPress: onSeeAll } : undefined}
      />
    ) : (
      <EmptyState title="No encontramos comercios" body="Probá con otra palabra." />
    );
  }
  return (
    <View className="gap-4">
      <View className="flex-row items-center gap-2">
        <View className="shrink grow">
          <FilterChips
            label="Ordenar por"
            options={SORT_FIELDS}
            value={sort.field}
            onChange={(field) => {
              // Choosing "Más cerca" is the explicit ask for the position.
              if (field === 'nearest' && !origin) requestLocation();
              setSort({ field, direction: defaultDirection(field) });
            }}
          />
        </View>
        <IconButton
          icon={sort.direction === 'asc' ? 'arrow-up' : 'arrow-down'}
          label={directionLabel(sort)}
          onPress={() => setSort({ ...sort, direction: toggleDirection(sort.direction) })}
        />
      </View>
      <TagFilter tags={tagOptions} value={activeTag} onChange={setTag} />
      <NearbyPrompt />
      {shown.length === 0 ? (
        <EmptyState title="No encontramos comercios" body="Probá con otra etiqueta o palabra." />
      ) : null}
      {shown.map((business) => (
        <BusinessCard
          key={business.businessId}
          business={business}
          distance={distanceLabel(origin, business)}
          onLeft={invalidateBookings}
        />
      ))}
    </View>
  );
}
