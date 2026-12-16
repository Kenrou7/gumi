import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { useColors } from '@/design/ThemeProvider';
import { FilterChips } from '@/features/explore/FilterChips';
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
import { TextLink } from '@/ui/TextLink';
import { useToast } from '@/ui/toast/ToastProvider';

import { leaveBusiness, loadCreditHistory, loadMyBusinesses } from './myBusinessesApi';
import {
  deltaText,
  entryLabel,
  expiryLabel,
  filterMyBusinesses,
  leaveWarning,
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

/** Big credits number + expiry, so the balance reads at a glance (the word never relies on color). */
function CreditsBlock({ business }: { business: MyBusiness }) {
  const colors = useColors();
  const expiry = expiryLabel(business.nextExpiry, business.credits);
  if (business.credits === 0) {
    return (
      <View className="flex-row items-center gap-2">
        <Ionicons aria-hidden name="alert-circle-outline" size={22} color={colors.inkSoft} />
        <Text className="font-bodyBold text-lead text-ink">Sin créditos</Text>
      </View>
    );
  }
  return (
    <View className="shrink gap-1">
      <View className="flex-row items-baseline gap-2">
        <Text className="font-heading text-headline text-ink">{business.credits}</Text>
        <Text className="font-bodyBold text-body text-ink">
          {business.credits === 1 ? 'crédito' : 'créditos'}
        </Text>
      </View>
      {expiry ? <Text className="font-body text-small text-inkSoft">{expiry}</Text> : null}
    </View>
  );
}

type BusinessCardProps = { business: MyBusiness; onLeft: () => Promise<void> };

function BusinessCard({ business, onLeft }: BusinessCardProps) {
  const router = useRouter();
  const colors = useColors();
  const showToast = useToast();
  const [showHistory, setShowHistory] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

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

  return (
    <Card>
      <Pressable
        accessibilityRole="link"
        accessibilityHint="Abre la página del comercio"
        onPress={() => router.push(`/${business.slug}`)}
        className="min-h-touch flex-row items-center gap-3 rounded-card active:bg-sunken"
      >
        <BusinessLogo name={business.name} slug={business.slug} path={business.logoPath} />
        <View className="shrink grow gap-1">
          <Text className="font-heading text-lead text-ink">{business.name}</Text>
          {business.address ? (
            <View className="flex-row items-center gap-1">
              <Ionicons aria-hidden name="location-outline" size={16} color={colors.inkSoft} />
              <Text className="shrink font-body text-small text-inkSoft">{business.address}</Text>
            </View>
          ) : null}
        </View>
        <Ionicons aria-hidden name="chevron-forward" size={20} color={colors.outline} />
      </Pressable>

      <View className="flex-row flex-wrap items-center justify-between gap-3 rounded-card bg-sunken p-4">
        <CreditsBlock business={business} />
        {business.hasPrices ? (
          <TextLink standalone label="Comprar" href={`/${business.slug}?${BUY_PARAM}=1`} />
        ) : null}
      </View>

      <View className="flex-row items-center justify-end gap-1">
        <IconButton
          icon="receipt-outline"
          label={showHistory ? 'Ocultar movimientos' : 'Ver movimientos'}
          onPress={() => setShowHistory(!showHistory)}
        />
        <IconButton
          icon="exit-outline"
          label="Dejar este comercio"
          onPress={() => setConfirming(true)}
          disabled={confirming}
        />
      </View>
      {showHistory ? <HistoryList slug={business.slug} /> : null}
      {confirming ? (
        <View className="gap-2">
          <Text className="font-body text-caption text-ink">{leaveWarning(business)}</Text>
          <View className="flex-row flex-wrap gap-2">
            <Button label="Sí, dejar" loading={busy} onPress={() => void leave()} />
            <Button
              label="No, quedarme"
              variant="ghost"
              disabled={busy}
              onPress={() => setConfirming(false)}
            />
          </View>
        </View>
      ) : null}
    </Card>
  );
}

/** Explorar's "Mis comercios" filter: shops the student attends, credits, movements and leaving. */
export function MyBusinessesList({ query, onSeeAll }: { query: string; onSeeAll?: () => void }) {
  const userId = useUserId() ?? '';
  const [sort, setSort] = useMyBusinessesSort();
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
  const shown = sortMyBusinesses(filterMyBusinesses(businesses, query), sort);
  if (shown.length === 0) {
    return query.trim() === '' ? (
      <EmptyState
        title="Todavía no tenés comercios"
        body="Cuando reserves tu primera clase, el comercio aparece acá con tus créditos."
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
            onChange={(field) => setSort({ field, direction: defaultDirection(field) })}
          />
        </View>
        <IconButton
          icon={sort.direction === 'asc' ? 'arrow-up' : 'arrow-down'}
          label={directionLabel(sort)}
          onPress={() => setSort({ ...sort, direction: toggleDirection(sort.direction) })}
        />
      </View>
      {shown.map((business) => (
        <BusinessCard key={business.businessId} business={business} onLeft={invalidateBookings} />
      ))}
    </View>
  );
}
