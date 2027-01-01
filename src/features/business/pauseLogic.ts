import type { Word } from '@/features/vocabulary/vocabulary';

/** What pausing the business does, spelled out before the owner confirms. */
export function pauseWarning(booker: Word): string {
  return `Tu comercio deja de aparecer en Explorar y no recibe reservas nuevas. Cancelamos las reservas futuras de tus ${booker.plural} y les devolvemos los créditos. Podés reactivarlo cuando quieras; las reservas canceladas no vuelven.`;
}

/** Toast after pausing, with how many future bookings were cancelled. */
export function pausedMessage(cancelled: number): string {
  if (cancelled === 0) return 'Pausamos tu comercio.';
  return cancelled === 1
    ? 'Pausamos tu comercio y cancelamos 1 reserva.'
    : `Pausamos tu comercio y cancelamos ${cancelled} reservas.`;
}
