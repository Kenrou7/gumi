import { useRouter, type Href } from 'expo-router';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Text, View } from 'react-native';

import { useUserId } from '@/features/auth/AuthProvider';
import { MyBusinessesList } from '@/features/myBusinesses/MyBusinessesList';
import { getSupabase } from '@/lib/supabase/client';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { EmptyState } from '@/ui/EmptyState';
import { Screen } from '@/ui/Screen';
import { ScreenHeader } from '@/ui/ScreenHeader';
import { TextField } from '@/ui/TextField';

import { BusinessRow } from './BusinessRow';
import { EXPLORE_PAGE_SIZE, listPublicBusinesses } from './exploreApi';
import { useExploreFilter } from './exploreFilterPrefs';
import { filterOptions } from './exploreFilters';
import { FilterChips } from './FilterChips';
import { appendPage, type ExploreList } from './exploreLogic';

/** Wait for a pause in typing before asking the server. */
const SEARCH_DELAY_MS = 300;

type Loaded = { state: 'loading' } | { state: 'failed' } | ({ state: 'ready' } & ExploreList);

/** Comercios (route /explorar): every listed shop, searchable by name or neighborhood. Open with or without a session. */
export function ExploreScreen({ top }: { top?: ReactNode }) {
  const router = useRouter();
  const userId = useUserId();
  const options = filterOptions(userId !== null);
  const [filter, setFilter] = useExploreFilter(userId !== null);
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [loaded, setLoaded] = useState<Loaded>({ state: 'loading' });
  const [loadingMore, setLoadingMore] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => setSearch(query.trim()), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [query]);

  // Results belong to one search (and retry): anything else on screen is stale, so show loading.
  const requestKey = `${attempt}:${search}`;
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const shown: Loaded = loadedKey === requestKey ? loaded : { state: 'loading' };

  useEffect(() => {
    let cancelled = false;
    const finish = (next: Loaded) => {
      if (cancelled) return;
      setLoaded(next);
      setLoadedKey(requestKey);
    };
    listPublicBusinesses(getSupabase(), search, 0)
      .then((page) => finish({ state: 'ready', ...appendPage([], page, EXPLORE_PAGE_SIZE) }))
      .catch((error: unknown) => {
        console.error('No se pudieron listar los comercios', error);
        finish({ state: 'failed' });
      });
    return () => {
      cancelled = true;
    };
  }, [search, requestKey]);

  const loadMore = useCallback(async () => {
    if (loaded.state !== 'ready' || loadingMore) return;
    setLoadingMore(true);
    try {
      const page = await listPublicBusinesses(getSupabase(), search, loaded.items.length);
      setLoaded({ state: 'ready', ...appendPage(loaded.items, page, EXPLORE_PAGE_SIZE) });
    } catch (error) {
      console.error('No se pudieron listar más comercios', error);
    } finally {
      setLoadingMore(false);
    }
  }, [loaded, loadingMore, search]);

  return (
    <Screen top={top}>
      <ScreenHeader title="Comercios" subtitle="Encontrá comercios y reservá tu clase." />
      <TextField
        label="Buscar comercio"
        hint="Por nombre, dirección o barrio."
        placeholder="Ej. yoga, Palermo"
        value={query}
        onChangeText={setQuery}
        autoCorrect={false}
        returnKeyType="search"
        accessibilityRole="search"
      />
      {options.length > 1 && filter !== null ? (
        <FilterChips options={options} value={filter} onChange={setFilter} />
      ) : null}
      {filter === null ? (
        <Text className="text-center font-body text-body text-inkSoft">Buscando…</Text>
      ) : filter === 'mine' ? (
        <MyBusinessesList query={search} onSeeAll={() => setFilter('all')} />
      ) : (
        <Results
          loaded={shown}
          searching={search !== ''}
          loadingMore={loadingMore}
          onOpen={(slug) => router.push(`/${slug}` as Href)}
          onRetry={() => setAttempt(attempt + 1)}
          onMore={() => void loadMore()}
        />
      )}
    </Screen>
  );
}

type ResultsProps = {
  loaded: Loaded;
  searching: boolean;
  loadingMore: boolean;
  onOpen: (slug: string) => void;
  onRetry: () => void;
  onMore: () => void;
};

function Results({ loaded, searching, loadingMore, onOpen, onRetry, onMore }: ResultsProps) {
  if (loaded.state === 'loading') {
    return <Text className="text-center font-body text-body text-inkSoft">Buscando…</Text>;
  }
  if (loaded.state === 'failed') {
    return (
      <Card>
        <Text className="font-body text-body text-ink">No pudimos cargar los comercios.</Text>
        <Button label="Reintentar" variant="secondary" onPress={onRetry} />
      </Card>
    );
  }
  if (loaded.items.length === 0) {
    return searching ? (
      <EmptyState
        title="No encontramos comercios"
        body="Probá con otra palabra o con el nombre del barrio."
      />
    ) : (
      <EmptyState
        title="Todavía no hay comercios"
        body="Si tu profe te pasó un link o un QR, abrilo para ver sus horarios."
      />
    );
  }
  return (
    <View className="gap-1 self-stretch">
      <Text accessibilityLiveRegion="polite" className="font-body text-small text-inkSoft">
        {loaded.items.length === 1
          ? '1 comercio'
          : `${loaded.items.length}${loaded.hasMore ? '+' : ''} comercios`}
      </Text>
      <View className="self-stretch rounded-card border-2 border-hairline bg-surface p-2">
        {loaded.items.map((business) => (
          <BusinessRow
            key={business.slug}
            business={business}
            onOpen={() => onOpen(business.slug)}
          />
        ))}
      </View>
      {loaded.hasMore ? (
        <View className="items-center pt-3">
          <Button
            label="Ver más comercios"
            variant="secondary"
            loading={loadingMore}
            onPress={onMore}
          />
        </View>
      ) : null}
    </View>
  );
}
