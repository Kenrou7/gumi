import { ReadValue } from '@/ui/ReadValue';

import type { EditableBusiness } from './businessApi';

export type EditedKey = keyof EditableBusiness;

export const PROFILE_KEYS = ['name', 'address', 'contactPhone', 'description'] as const;
export const BOOKING_RULE_KEYS = ['cancellationEnabled', 'requiresValidation'] as const;
export const DISCOVERY_KEYS = ['listedInExplore'] as const;

/** Whether the modal's draft differs from what is saved in `keys` (to ask before discarding). */
export function hasBusinessChanges(
  saved: EditableBusiness,
  draft: EditableBusiness,
  keys: readonly EditedKey[],
): boolean {
  return keys.some((key) => saved[key] !== draft[key]);
}

type ViewProps = { business: EditableBusiness };

/** What the clients see: name, address, phone and description, as fixed text. */
export function ProfileReadView({ business }: ViewProps) {
  return (
    <>
      <ReadValue label="Nombre del comercio" value={business.name} />
      <ReadValue label="Dirección" value={business.address} />
      <ReadValue label="Teléfono / WhatsApp de contacto" value={business.contactPhone} />
      <ReadValue label="Descripción corta" value={business.description} />
    </>
  );
}

/** The booking rules, as fixed text. */
export function BookingRulesReadView({ business }: ViewProps) {
  return (
    <>
      <ReadValue
        label="Cancelar con 24 h"
        value={business.cancellationEnabled ? 'Permitido' : 'No se puede cancelar'}
      />
      <ReadValue
        label="Validar cada reserva"
        value={business.requiresValidation ? 'Sí, la confirmás vos' : 'No, se confirman solas'}
      />
    </>
  );
}

/** Whether the shop shows up in Explorar, as fixed text. */
export function DiscoveryReadView({ business }: ViewProps) {
  return (
    <ReadValue
      label="Aparecer en Explorar"
      value={business.listedInExplore ? 'Sí' : 'No, solo con tu link o QR'}
    />
  );
}
