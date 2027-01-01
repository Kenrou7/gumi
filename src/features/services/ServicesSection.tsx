import { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { PanelModal } from '@/features/schedule/PanelModal';
import { getSupabase } from '@/lib/supabase/client';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { useToast } from '@/ui/toast/ToastProvider';

import type { ServiceInput } from './serviceLogic';
import { SchedulingRulesField } from './SchedulingRulesField';
import { ServiceMenu } from './ServiceMenu';
import { ServiceModal } from './ServiceModal';
import { ServiceRow } from './ServiceRow';
import {
  deleteService,
  loadSchedulingRules,
  loadServices,
  saveService,
  serviceErrorMessage,
  setServiceActive,
  type SchedulingRules,
  type Service,
} from './servicesApi';

type OpenPanel = { kind: 'new' } | { kind: 'menu' | 'details' | 'edit' | 'delete'; id: string };

/** "Servicios" in Mi comercio: what the shop offers, and how its turns are spaced. */
export function ServicesSection({ businessId }: { businessId: string }) {
  const showToast = useToast();
  const [services, setServices] = useState<Service[] | null>(null);
  const [rules, setRules] = useState<SchedulingRules | null>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState<OpenPanel | null>(null);
  const [attempt, setAttempt] = useState(0);

  const openService =
    open && open.kind !== 'new' ? services?.find((s) => s.id === open.id) : undefined;

  const refresh = useCallback(async () => {
    setServices(await loadServices(getSupabase(), businessId));
  }, [businessId]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      loadServices(getSupabase(), businessId),
      loadSchedulingRules(getSupabase(), businessId),
    ])
      .then(([loadedServices, loadedRules]) => {
        if (cancelled) return;
        setServices(loadedServices);
        setRules(loadedRules);
        setFailed(false);
      })
      .catch((error: unknown) => {
        console.error('No se pudieron leer los servicios', error);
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
      await refresh();
    } catch (error) {
      console.error('No se pudo guardar el servicio', error);
      showToast(serviceErrorMessage(error), 'error');
      return false;
    }
    showToast(success, 'success');
    return true;
  }

  async function submit(input: ServiceInput) {
    const id = open && open.kind !== 'new' ? open.id : null;
    const saved = await run(
      () => saveService(getSupabase(), businessId, id, input),
      'Guardamos el servicio.',
    );
    if (saved) setOpen(null);
  }

  function toggleActive(service: Service) {
    void run(
      () => setServiceActive(getSupabase(), service.id, !service.active),
      service.active ? 'Desactivamos el servicio.' : 'Activamos el servicio.',
    );
  }

  async function confirmDelete(service: Service) {
    await run(() => deleteService(getSupabase(), service.id), 'Borramos el servicio.');
    setOpen(null);
  }

  function actionsFor(service: Service) {
    return {
      onDetails: () => setOpen({ kind: 'details', id: service.id }),
      onEdit: () => setOpen({ kind: 'edit', id: service.id }),
      onToggleActive: () => toggleActive(service),
      onDelete: () => setOpen({ kind: 'delete', id: service.id }),
    };
  }

  if (failed) {
    return (
      <Card>
        <Text className="font-body text-body text-ink">No pudimos cargar tus servicios.</Text>
        <Button label="Reintentar" variant="secondary" onPress={() => setAttempt(attempt + 1)} />
      </Card>
    );
  }
  if (!services || !rules) return null;

  return (
    <Card>
      <Text accessibilityRole="header" className="font-heading text-title text-ink">
        Servicios
      </Text>
      <Text className="font-body text-caption text-inkSoft">
        Lo que ofrecés reservar a cualquier hora libre, con su duración y precio en pesos.
      </Text>
      {services.length === 0 ? (
        <Text className="font-body text-caption text-inkSoft">
          Todavía no cargaste servicios. Ejemplo: Alfarería inicial, 1 h 30 min, $ 55.000.
        </Text>
      ) : null}
      {services.map((service) => (
        <ServiceRow
          key={service.id}
          service={service}
          onOpenMenu={() => setOpen({ kind: 'menu', id: service.id })}
        />
      ))}
      <Button
        label="Agregar servicio"
        variant="secondary"
        onPress={() => setOpen({ kind: 'new' })}
      />
      <SchedulingRulesField businessId={businessId} rules={rules} onSaved={setRules} />

      {open?.kind === 'new' ? (
        <ServiceModal
          service={null}
          initialMode="edit"
          onSave={submit}
          onToggleActive={() => undefined}
          onDelete={() => undefined}
          onClose={() => setOpen(null)}
        />
      ) : null}
      {open?.kind === 'menu' && openService ? (
        <ServiceMenu
          service={openService}
          onClose={() => setOpen(null)}
          {...actionsFor(openService)}
        />
      ) : null}
      {(open?.kind === 'details' || open?.kind === 'edit') && openService ? (
        <ServiceModal
          key={open.kind}
          service={openService}
          initialMode={open.kind === 'edit' ? 'edit' : 'view'}
          onSave={submit}
          onToggleActive={() => toggleActive(openService)}
          onDelete={actionsFor(openService).onDelete}
          onClose={() => setOpen(null)}
        />
      ) : null}
      {open?.kind === 'delete' && openService ? (
        <PanelModal onClose={() => setOpen(null)}>
          <Text accessibilityRole="header" className="font-bodyBold text-lead text-ink">
            ¿Borrar {openService.name}?
          </Text>
          <Text className="font-body text-body text-ink">
            Se borra para siempre. Si solo querés que tus clientes no lo vean, desactivalo.
          </Text>
          <View className="flex-row flex-wrap gap-2">
            <Button label="Aceptar" onPress={() => void confirmDelete(openService)} />
            <Button label="Cancelar" variant="ghost" onPress={() => setOpen(null)} />
          </View>
        </PanelModal>
      ) : null}
    </Card>
  );
}
