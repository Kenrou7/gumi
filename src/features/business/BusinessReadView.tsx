import { ReadValue } from '@/ui/ReadValue';

import type { EditableBusiness } from './businessApi';

const EDITED_KEYS = [
  'name',
  'address',
  'contactPhone',
  'description',
  'cancellationEnabled',
  'listedInExplore',
  'requiresValidation',
] as const;

/** Whether the modal's draft differs from what is saved (to ask before discarding). */
export function hasBusinessChanges(saved: EditableBusiness, draft: EditableBusiness): boolean {
  return EDITED_KEYS.some((key) => saved[key] !== draft[key]);
}

/** The shop's saved data as fixed text; editing happens in the modal behind the pencil. */
export function BusinessReadView({ business }: { business: EditableBusiness }) {
  return (
    <>
      <ReadValue label="Nombre del comercio" value={business.name} />
      <ReadValue label="Dirección" value={business.address} />
      <ReadValue label="Teléfono / WhatsApp de contacto" value={business.contactPhone} />
      <ReadValue label="Descripción corta" value={business.description} />
      <ReadValue
        label="Cancelar con 24 h"
        value={business.cancellationEnabled ? 'Permitido' : 'No se puede cancelar'}
      />
      <ReadValue
        label="Validar cada reserva"
        value={business.requiresValidation ? 'Sí, la confirmás vos' : 'No, se confirman solas'}
      />
      <ReadValue
        label="Aparecer en Explorar"
        value={business.listedInExplore ? 'Sí' : 'No, solo con tu link o QR'}
      />
    </>
  );
}
