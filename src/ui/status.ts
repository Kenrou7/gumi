import { colors, type ColorToken } from '@/design/tokens';

/** Booking states shown to students and teachers. */
export type BookingStatus = 'confirmed' | 'waitlist' | 'offered' | 'cancelled' | 'attended';

export type StatusAppearance = {
  label: string;
  text: ColorToken;
  background: ColorToken;
};

export const STATUS_APPEARANCE: Record<BookingStatus, StatusAppearance> = {
  confirmed: { label: 'Reservado', text: 'mint', background: 'mintSoft' },
  waitlist: { label: 'En lista de espera', text: 'lemon', background: 'lemonSoft' },
  offered: { label: 'Lugar disponible', text: 'raspberry', background: 'raspberrySoft' },
  cancelled: { label: 'Cancelado', text: 'inkSoft', background: 'neutralSoft' },
  attended: { label: 'Asistió', text: 'ink', background: 'sunken' },
};

export function statusColors(status: BookingStatus): { text: string; background: string } {
  const appearance = STATUS_APPEARANCE[status];
  return { text: colors[appearance.text], background: colors[appearance.background] };
}
