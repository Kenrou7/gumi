import { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { BUY_PARAM } from '@/features/checkout/checkoutLogic';
import { formatSessionStart } from '@/features/schedule/scheduleLogic';
import { getSupabase } from '@/lib/supabase/client';
import { BusinessLogo } from '@/ui/BusinessLogo';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { EmptyState } from '@/ui/EmptyState';
import { TextLink } from '@/ui/TextLink';
import { useToast } from '@/ui/toast/ToastProvider';

import { leaveBusiness, loadCreditHistory, loadMyBusinesses } from './myBusinessesApi';
import {
  creditsLabel,
  deltaText,
  entryLabel,
  filterMyBusinesses,
  leaveWarning,
  type CreditEntry,
  type MyBusiness,
} from './myBusinessesLogic';

function HistoryList({ slug }: { slug: string }) {
  const [entries, setEntries] = useState<CreditEntry[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    loadCreditHistory(getSupabase(), slug)
      .then(setEntries)
      .catch((cause: unknown) => {
        console.error('No se pudo leer el historial de créditos', cause);
        setFailed(true);
      });
  }, [slug]);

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

type BusinessRowProps = { business: MyBusiness; onLeft: () => Promise<void> };

function BusinessRow({ business, onLeft }: BusinessRowProps) {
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
    <View className="gap-2 border-b border-hairline pb-4">
      <View className="flex-row items-center gap-3">
        <BusinessLogo name={business.name} slug={business.slug} path={business.logoPath} />
        <View className="shrink grow gap-1">
          <Text className="font-bodyBold text-body text-ink">{business.name}</Text>
          <Text className="font-body text-small text-inkSoft">
            {creditsLabel(business.credits)}
          </Text>
        </View>
      </View>
      <View className="flex-row flex-wrap items-center gap-2">
        <TextLink standalone label="Ver comercio" href={`/${business.slug}`} />
        {business.hasPrices ? (
          <TextLink standalone label="Comprar" href={`/${business.slug}?${BUY_PARAM}=1`} />
        ) : null}
        <Button
          label={showHistory ? 'Ocultar movimientos' : 'Ver movimientos'}
          variant="ghost"
          onPress={() => setShowHistory(!showHistory)}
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
      ) : (
        <View className="flex-row">
          <Button label="Dejar este comercio" variant="ghost" onPress={() => setConfirming(true)} />
        </View>
      )}
    </View>
  );
}

/** Explorar's "Mis comercios" filter: shops the student attends, credits, movements and leaving. */
export function MyBusinessesList({ query, onSeeAll }: { query: string; onSeeAll?: () => void }) {
  const [businesses, setBusinesses] = useState<MyBusiness[] | null>(null);
  const [failed, setFailed] = useState(false);

  const reload = useCallback(async () => {
    try {
      setBusinesses(await loadMyBusinesses(getSupabase()));
      setFailed(false);
    } catch (cause) {
      console.error('No se pudieron leer tus comercios', cause);
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch
    void reload();
  }, [reload]);

  if (failed) {
    return (
      <Card>
        <Text className="font-body text-body text-ink">No pudimos cargar tus comercios.</Text>
        <Button label="Reintentar" variant="secondary" onPress={() => void reload()} />
      </Card>
    );
  }
  if (!businesses) {
    return <Text className="text-center font-body text-body text-inkSoft">Buscando…</Text>;
  }
  const shown = filterMyBusinesses(businesses, query);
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
    <Card>
      {shown.map((business) => (
        <BusinessRow key={business.businessId} business={business} onLeft={reload} />
      ))}
    </Card>
  );
}
