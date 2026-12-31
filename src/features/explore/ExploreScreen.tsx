import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Text, View } from 'react-native';

import { useUserId } from '@/features/auth/AuthProvider';
import type { Coordinates } from '@/features/business/locationLogic';
import { NearbyPrompt } from '@/features/nearby/NearbyPrompt';
import { distanceLabel, sortByDistance } from '@/features/nearby/nearbyLogic';
import { useUserLocation } from '@/features/nearby/userLocation';
import { MyBusinessesList } from '@/features/myBusinesses/MyBusinessesList';
import { ActiveTag } from '@/features/tags/ActiveTag';
import { tagFromParam } from '@/features/tags/tagLogic';
import { TagFilter } from '@/features/tags/TagFilter';
import { loadTagCatalog } from '@/features/tags/tagsApi';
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
import { TeachPrompt } from './TeachPrompt';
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
  const [order, setOrder] = useState<ExploreOrder>('name');
  // The tag lives in the link (?etiqueta=…), so it can be shared and Back undoes it.
  const params = useLocalSearchParams<{ etiqueta?: string | string[] }>();
  const tag = tagFromParam(params.etiqueta);
  const setTag = (next: string) => router.setParams({ etiqueta: next === '' ? undefined : next });
  const [tagOptions, setTagOptions] = useState<string[]>([]);
  const { location: origin, request: requestLocation } = useUserLocation();

  useEffect(() => {
    const timer = setTimeout(() => setSearch(query.trim()), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [query]);

  // The filter is a convenience: if the catalog doesn't load, the list still works.
  useEffect(() => {
    let cancelled = false;
    loadTagCatalog(getSupabase())
      .then((catalog) => {
        if (!cancelled) setTagOptions(catalog.map((entry) => entry.name));
      })
      .catch((error: unknown) => console.error('No se pudieron leer las etiquetas', error));
    return () => {
      cancelled = true;
    };
  }, []);

  // Results belong to one search (and retry): anything else on screen is stale, so show loading.
  const requestKey = `${attempt}:${search}:${tag}`;
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const shown: Loaded = loadedKey === requestKey ? loaded : { state: 'loading' };

  useEffect(() => {
    let cancelled = false;
    const finish = (next: Loaded) => {
      if (cancelled) return;
      setLoaded(next);
      setLoadedKey(requestKey);
    };
    listPublicBusinesses(getSupabase(), search, 0, tag)
      .then((page) => finish({ state: 'ready', ...appendPage([], page, EXPLORE_PAGE_SIZE) }))
      .catch((error: unknown) => {
        console.error('No se pudieron listar los comercios', error);
        finish({ state: 'failed' });
      });
    return () => {
      cancelled = true;
    };
  }, [search, tag, requestKey]);

  const loadMore = useCallback(async () => {
    if (loaded.state !== 'ready' || loadingMore) return;
    setLoadingMore(true);
    try {
      const page = await listPublicBusinesses(getSupabase(), search, loaded.items.length, tag);
      setLoaded({ state: 'ready', ...appendPage(loaded.items, page, EXPLORE_PAGE_SIZE) });
    } catch (error) {
      console.error('No se pudieron listar más comercios', error);
    } finally {
      setLoadingMore(false);
    }
  }, [loaded, loadingMore, search, tag]);

  // Pages come ordered by name from the server, so "closest" needs every shop before it can rank
  // them. Only the size of `items` triggers it: a failed page doesn't loop.
  const loadMoreRef = useRef(loadMore);
  useEffect(() => {
    loadMoreRef.current = loadMore;
  });
  const needsEverything = order === 'nearest' && origin !== null;
  const pending = shown.state === 'ready' && shown.hasMore;
  const itemCount = shown.state === 'ready' ? shown.items.length : 0;
  useEffect(() => {
    if (needsEverything && pending) void loadMoreRef.current();
  }, [needsEverything, pending, itemCount]);

  const chooseOrder = (next: ExploreOrder) => {
    // Choosing "Más cerca" is the explicit ask for the position.
    if (next === 'nearest' && !origin) requestLocation();
    setOrder(next);
  };
  const ranked: Loaded =
    shown.state === 'ready' && needsEverything && origin
      ? { ...shown, items: sortByDistance(shown.items, origin) }
      : shown;

  return (
    <Screen top={top}>
      <ScreenHeader title="Comercios" subtitle="Encontrá comercios y hacé tu reserva." />
      {/* Above the filters, so both "Todos" and "Mis comercios" show it. */}
      <TeachPrompt />
      <TextField
        label="Buscar comercio"
        clearLabel="Borrar búsqueda"
        hint="Por nombre, dirección o barrio."
        placeholder="Ej. alfarería, Barracas"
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
        <>
          {tag !== '' ? <ActiveTag tag={tag} onClear={() => setTag('')} /> : null}
          <TagFilter tags={tagOptions} value={tag} onChange={setTag} />
          <Results
            loaded={ranked}
            origin={origin}
            order={order}
            onOrder={chooseOrder}
            searching={search !== '' || tag !== ''}
            loadingMore={loadingMore}
            onOpen={(slug) => router.push(`/${slug}` as Href)}
            onRetry={() => setAttempt(attempt + 1)}
            onMore={() => void loadMore()}
          />
        </>
      )}
    </Screen>
  );
}

type ExploreOrder = 'name' | 'nearest';

const ORDER_OPTIONS: { id: ExploreOrder; label: string }[] = [
  { id: 'name', label: 'Nombre' },
  { id: 'nearest', label: 'Más cerca' },
];

type ResultsProps = {
  loaded: Loaded;
  origin: Coordinates | null;
  order: ExploreOrder;
  onOrder: (order: ExploreOrder) => void;
  searching: boolean;
  loadingMore: boolean;
  onOpen: (slug: string) => void;
  onRetry: () => void;
  onMore: () => void;
};

function Results({
  loaded,
  origin,
  order,
  onOrder,
  searching,
  loadingMore,
  onOpen,
  onRetry,
  onMore,
}: ResultsProps) {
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
        body="Si el comercio te pasó un link o un QR, abrilo para ver sus horarios."
      />
    );
  }
  return (
    <View className="gap-1 self-stretch">
      <View className="gap-3 pb-2">
        <FilterChips label="Ordenar por" options={ORDER_OPTIONS} value={order} onChange={onOrder} />
        <NearbyPrompt />
      </View>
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
            distance={distanceLabel(origin, business)}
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
