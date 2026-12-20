import { useCallback, useEffect, useState } from 'react';
import { Text } from 'react-native';

import { getSupabase } from '@/lib/supabase/client';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { TextField } from '@/ui/TextField';
import { useToast } from '@/ui/toast/ToastProvider';
import { useFocusRequest } from '@/ui/useFocusRequest';

import { PackForm } from './PackForm';
import { PackRow } from './PackRow';
import {
  loadPriceOptions,
  priceErrorMessage,
  reorderPacks,
  savePack,
  saveSinglePrice,
  setOptionActive,
  type PackValues,
  type PriceOption,
} from './pricingApi';
import { lastMissingIs } from '@/features/readiness/readinessLogic';
import { useReadiness, useRefreshReadiness } from '@/features/readiness/useReadiness';
import { moveItem, parseWholeNumber, validatePrice } from './pricingLogic';

type PricingSectionProps = {
  businessId: string;
  /** Arriving from "Para abrir reservas": focus the single-class price once it is shown. */
  focusRequested?: boolean;
  onFocused?: () => void;
};

/** "Precios" in Comercio: the single-class price and the list of packs. */
export function PricingSection({
  businessId,
  focusRequested = false,
  onFocused = () => undefined,
}: PricingSectionProps) {
  const showToast = useToast();
  const singleRef = useFocusRequest(focusRequested, onFocused);
  const readiness = useReadiness(true);
  const refreshReadiness = useRefreshReadiness();
  const [options, setOptions] = useState<PriceOption[] | null>(null);
  const [failed, setFailed] = useState(false);
  // 'new' = adding a pack; an id = editing that pack; null = just the list.
  const [editing, setEditing] = useState<'new' | string | null>(null);
  // null = not typed yet: the field shows the saved price.
  const [typedSingle, setTypedSingle] = useState<string | null>(null);
  const [singleError, setSingleError] = useState<string | undefined>();
  const [savingSingle, setSavingSingle] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const single = options?.find((o) => o.kind === 'single') ?? null;
  const packs = options?.filter((o) => o.kind === 'pack') ?? [];
  const singleText = typedSingle ?? (single ? String(single.priceArs) : '');

  const refresh = useCallback(async () => {
    try {
      setOptions(await loadPriceOptions(getSupabase(), businessId));
      setFailed(false);
    } catch (error) {
      console.error('No se pudieron leer los precios', error);
      setFailed(true);
    }
  }, [businessId]);

  useEffect(() => {
    let cancelled = false;
    loadPriceOptions(getSupabase(), businessId)
      .then((loaded) => {
        if (cancelled) return;
        setOptions(loaded);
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
      'Guardamos el precio de la clase.',
    );
    setSavingSingle(false);
  }

  async function submitPack(values: PackValues) {
    const id = editing === 'new' ? null : editing;
    const saved = await run(
      () => savePack(getSupabase(), businessId, id, values),
      'Guardamos el pack.',
    );
    if (saved) setEditing(null);
  }

  async function move(index: number, step: -1 | 1) {
    const ordered = moveItem(packs, index, step).map((p) => p.id);
    await run(() => reorderPacks(getSupabase(), businessId, ordered), 'Cambiamos el orden.');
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
        Lo que ven tus alumnos en la página de tu comercio. Los montos son en pesos argentinos.
      </Text>
      {lastMissingIs(readiness, 'price') ? (
        <Text className="font-bodyBold text-caption text-ink">
          Sin al menos un precio activo, tus alumnos no ven tus clases.
        </Text>
      ) : null}
      <TextField
        ref={singleRef}
        label="Precio por clase suelta (en pesos)"
        hint="Lo que cuesta una clase sola."
        value={singleText}
        onChangeText={setTypedSingle}
        error={singleError}
        keyboardType="number-pad"
        maxLength={10}
      />
      <Button
        label="Guardar precio de la clase"
        variant="secondary"
        loading={savingSingle}
        onPress={() => void submitSingle()}
      />
      <Text accessibilityRole="header" className="font-bodyBold text-lead text-ink">
        Packs
      </Text>
      {packs.length === 0 && editing !== 'new' ? (
        <Text className="font-body text-caption text-inkSoft">
          Todavía no cargaste packs. Ejemplo: 4 clases por $ 110.000.
        </Text>
      ) : null}
      {packs.length > 1 ? (
        <Text className="font-body text-caption text-inkSoft">
          El orden es el que ven tus alumnos.
        </Text>
      ) : null}
      {packs.map((pack, index) =>
        editing === pack.id ? (
          <PackForm
            key={pack.id}
            pack={pack}
            onSave={submitPack}
            onCancel={() => setEditing(null)}
          />
        ) : (
          <PackRow
            key={pack.id}
            pack={pack}
            singlePrice={single?.active ? single.priceArs : null}
            canMoveUp={index > 0}
            canMoveDown={index < packs.length - 1}
            onEdit={() => setEditing(pack.id)}
            onToggleActive={() =>
              void run(
                () => setOptionActive(getSupabase(), pack.id, !pack.active),
                pack.active ? 'Desactivamos el pack.' : 'Activamos el pack.',
              )
            }
            onMove={(step) => void move(index, step)}
          />
        ),
      )}
      {editing === 'new' ? (
        <PackForm pack={null} onSave={submitPack} onCancel={() => setEditing(null)} />
      ) : (
        <Button label="Agregar pack" variant="secondary" onPress={() => setEditing('new')} />
      )}
    </Card>
  );
}
