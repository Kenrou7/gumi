import { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { lastMissingIs } from '@/features/readiness/readinessLogic';
import { useReadiness, useRefreshReadiness } from '@/features/readiness/useReadiness';
import { PanelModal } from '@/features/schedule/PanelModal';
import { getSupabase } from '@/lib/supabase/client';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { IconButton } from '@/ui/IconButton';
import { PriceField } from '@/ui/PriceField';
import { useToast } from '@/ui/toast/ToastProvider';
import { useFocusRequest } from '@/ui/useFocusRequest';

import { PackMenu } from './PackMenu';
import { PackModal } from './PackModal';
import { PackRow } from './PackRow';
import {
  deletePack,
  loadPriceOptions,
  loadSoldOptionIds,
  priceErrorMessage,
  reorderPacks,
  savePack,
  saveSinglePrice,
  setOptionActive,
  type PackValues,
  type PriceOption,
} from './pricingApi';
import { useBusinessVocabulary } from '@/features/vocabulary/useBusinessVocabulary';
import { phrase } from '@/features/vocabulary/vocabulary';

import { moveItem, packName, parseWholeNumber, validatePrice } from './pricingLogic';

type PricingSectionProps = {
  businessId: string;
  /** Arriving from "Para abrir reservas": focus the single-class price once it is shown. */
  focusRequested?: boolean;
  onFocused?: () => void;
};

/** What is open over the list: a pack's menu, detail, edit form or delete question; or the new-pack form. */
type OpenPanel = { kind: 'new' } | { kind: 'menu' | 'details' | 'edit' | 'delete'; id: string };

/** "Precios" in Comercio: the single-class price and the list of packs. */
export function PricingSection({
  businessId,
  focusRequested = false,
  onFocused = () => undefined,
}: PricingSectionProps) {
  const showToast = useToast();
  const { bookable, booker } = useBusinessVocabulary(businessId);
  const singleRef = useFocusRequest(focusRequested, onFocused);
  const readiness = useReadiness(true);
  const refreshReadiness = useRefreshReadiness();
  const [options, setOptions] = useState<PriceOption[] | null>(null);
  // Packs bought (or waiting for a payment): they are deactivated, never deleted.
  const [soldIds, setSoldIds] = useState<Set<string>>(new Set());
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState<OpenPanel | null>(null);
  // "Ordenar" mode: the rows show move arrows instead of the "⋮" menu.
  const [ordering, setOrdering] = useState(false);
  // null = not typed yet: the field shows the saved price.
  const [typedSingle, setTypedSingle] = useState<string | null>(null);
  const [singleError, setSingleError] = useState<string | undefined>();
  const [savingSingle, setSavingSingle] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const single = options?.find((o) => o.kind === 'single') ?? null;
  const packs = options?.filter((o) => o.kind === 'pack') ?? [];
  const singleText = typedSingle ?? (single ? String(single.priceArs) : '');
  const openPack = open && open.kind !== 'new' ? packs.find((p) => p.id === open.id) : undefined;
  const singlePrice = single?.active ? single.priceArs : null;

  const refresh = useCallback(async () => {
    try {
      const [loaded, sold] = await Promise.all([
        loadPriceOptions(getSupabase(), businessId),
        loadSoldOptionIds(getSupabase(), businessId),
      ]);
      setOptions(loaded);
      setSoldIds(sold);
      setFailed(false);
    } catch (error) {
      console.error('No se pudieron leer los precios', error);
      setFailed(true);
    }
  }, [businessId]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      loadPriceOptions(getSupabase(), businessId),
      loadSoldOptionIds(getSupabase(), businessId),
    ])
      .then(([loaded, sold]) => {
        if (cancelled) return;
        setOptions(loaded);
        setSoldIds(sold);
        setFailed(false);
      })
      .catch((error: unknown) => {
        console.error('No se pudieron leer los precios', error);
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [businessId, attempt]);

  /** Runs a write, then reloads; shows the database's verdict as a toast when it fails. */
  async function run(action: () => Promise<void>, success: string): Promise<boolean> {
    try {
      await action();
    } catch (error) {
      console.error('No se pudo guardar el precio', error);
      showToast(priceErrorMessage(error), 'error');
      return false;
    }
    await refresh();
    void refreshReadiness();
    showToast(success, 'success');
    return true;
  }

  async function submitSingle() {
    const error = validatePrice(singleText);
    setSingleError(error);
    if (error) return;
    setSavingSingle(true);
    await run(
      () =>
        saveSinglePrice(
          getSupabase(),
          businessId,
          single?.id ?? null,
          parseWholeNumber(singleText) ?? 0,
        ),
      phrase('Guardamos el precio de{ la/l} {word}.', bookable),
    );
    setSavingSingle(false);
  }

  async function submitPack(values: PackValues) {
    const id = open && open.kind !== 'new' ? open.id : null;
    const saved = await run(
      () => savePack(getSupabase(), businessId, id, values),
      'Guardamos el pack.',
    );
    if (saved) setOpen(null);
  }

  function toggleActive(pack: PriceOption) {
    void run(
      () => setOptionActive(getSupabase(), pack.id, !pack.active),
      pack.active ? 'Desactivamos el pack.' : 'Activamos el pack.',
    );
  }

  async function confirmDelete(pack: PriceOption) {
    await run(() => deletePack(getSupabase(), pack.id), 'Borramos el pack.');
    // Closed either way: if it was sold meanwhile the toast says so and the list reloaded.
    setOpen(null);
  }

  async function move(index: number, step: -1 | 1) {
    const ordered = moveItem(packs, index, step).map((p) => p.id);
    await run(() => reorderPacks(getSupabase(), businessId, ordered), 'Cambiamos el orden.');
  }

  /** Same actions in the "⋮" menu and in the detail modal; Borrar only for a pack never sold. */
  function actionsFor(pack: PriceOption) {
    return {
      onDetails: () => setOpen({ kind: 'details', id: pack.id }),
      onEdit: () => setOpen({ kind: 'edit', id: pack.id }),
      onToggleActive: () => toggleActive(pack),
      onDelete: soldIds.has(pack.id) ? null : () => setOpen({ kind: 'delete', id: pack.id }),
    };
  }

  if (failed) {
    return (
      <Card>
        <Text className="font-body text-body text-ink">No pudimos cargar tus precios.</Text>
        <Button label="Reintentar" variant="secondary" onPress={() => setAttempt(attempt + 1)} />
      </Card>
    );
  }
  if (!options) return null;

  return (
    <Card>
      <Text accessibilityRole="header" className="font-heading text-title text-ink">
        Precios
      </Text>
      <Text className="font-body text-caption text-inkSoft">
        {phrase('Lo que ven tus {word} en la página de tu comercio.', booker, 2)} Los montos son en
        pesos argentinos.
      </Text>
      {lastMissingIs(readiness, 'price') ? (
        <Text className="font-bodyBold text-caption text-ink">
          {`Sin al menos un precio activo, tus ${booker.plural} no ven tus ${bookable.plural}.`}
        </Text>
      ) : null}
      <PriceField
        ref={singleRef}
        label={phrase('Precio por {word} suelt{a/o} (en pesos)', bookable)}
        hint={phrase('Lo que cuesta {una/un} {word} {sola/solo}.', bookable)}
        value={singleText}
        onChangeText={setTypedSingle}
        error={singleError}
        maxDecimals={0}
      />
      <Button
        label={phrase('Guardar precio de{ la/l} {word}', bookable)}
        variant="secondary"
        loading={savingSingle}
        onPress={() => void submitSingle()}
      />
      <View className="flex-row items-center justify-between gap-2">
        <Text accessibilityRole="header" className="shrink font-bodyBold text-lead text-ink">
          Packs
        </Text>
        {packs.length > 1 ? (
          <IconButton
            icon={ordering ? 'checkmark' : 'swap-vertical'}
            label={ordering ? 'Terminar de ordenar los packs' : 'Ordenar los packs'}
            onPress={() => setOrdering(!ordering)}
          />
        ) : null}
      </View>
      {packs.length === 0 ? (
        <Text className="font-body text-caption text-inkSoft">
          {`Todavía no cargaste packs. Ejemplo: 4 ${bookable.plural} por $ 110.000.`}
        </Text>
      ) : null}
      {ordering ? (
        <Text className="font-body text-caption text-inkSoft">
          {phrase('El orden es el que ven tus {word}.', booker, 2)}
        </Text>
      ) : null}
      {packs.map((pack, index) => (
        <PackRow
          key={pack.id}
          pack={pack}
          word={bookable}
          ordering={ordering}
          canMoveUp={index > 0}
          canMoveDown={index < packs.length - 1}
          onOpenMenu={() => setOpen({ kind: 'menu', id: pack.id })}
          onMove={(step) => void move(index, step)}
        />
      ))}
      <Button label="Agregar pack" variant="secondary" onPress={() => setOpen({ kind: 'new' })} />

      {open?.kind === 'new' ? (
        <PackModal
          pack={null}
          initialMode="edit"
          singlePrice={singlePrice}
          bookable={bookable}
          booker={booker}
          onSave={submitPack}
          onToggleActive={() => undefined}
          onDelete={null}
          onClose={() => setOpen(null)}
        />
      ) : null}
      {open?.kind === 'menu' && openPack ? (
        <PackMenu
          pack={openPack}
          word={bookable}
          onClose={() => setOpen(null)}
          {...actionsFor(openPack)}
        />
      ) : null}
      {(open?.kind === 'details' || open?.kind === 'edit') && openPack ? (
        <PackModal
          key={open.kind}
          pack={openPack}
          initialMode={open.kind === 'edit' ? 'edit' : 'view'}
          singlePrice={singlePrice}
          bookable={bookable}
          booker={booker}
          onSave={submitPack}
          onToggleActive={() => toggleActive(openPack)}
          onDelete={actionsFor(openPack).onDelete}
          onClose={() => setOpen(null)}
        />
      ) : null}
      {open?.kind === 'delete' && openPack ? (
        <PanelModal onClose={() => setOpen(null)}>
          <Text accessibilityRole="header" className="font-bodyBold text-lead text-ink">
            ¿Borrar {packName(openPack, bookable)}?
          </Text>
          <Text className="font-body text-body text-ink">
            {phrase(
              'Se borra para siempre. Si solo querés que tus {word} no lo vean, desactivalo.',
              booker,
              2,
            )}
          </Text>
          <View className="flex-row flex-wrap gap-2">
            <Button label="Aceptar" onPress={() => void confirmDelete(openPack)} />
            <Button label="Cancelar" variant="ghost" onPress={() => setOpen(null)} />
          </View>
        </PanelModal>
      ) : null}
    </Card>
  );
}
