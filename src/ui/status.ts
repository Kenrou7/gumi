import { colors, type ColorToken, type Palette } from '@/design/tokens';

/** Booking and class-availability states shown to students and teachers. */
export type BookingStatus =
  | 'confirmed'
  | 'pending'
  | 'waitlist'
  | 'offered'
  | 'cancelled'
  | 'attended'
  | 'open'
  | 'full'
  | 'past';

export type StatusAppearance = {
  label: string;
  text: ColorToken;
  background: ColorToken;
};

export const STATUS_APPEARANCE: Record<BookingStatus, StatusAppearance> = {
  confirmed: { label: 'Reservado', text: 'mint', background: 'mintSoft' },
  pending: { label: 'Pendiente', text: 'lemon', background: 'lemonSoft' },
  waitlist: { label: 'En lista de espera', text: 'lemon', background: 'lemonSoft' },
  offered: { label: 'Lugar disponible', text: 'raspberry', background: 'raspberrySoft' },
  cancelled: { label: 'Cancelado', text: 'inkSoft', background: 'neutralSoft' },
  attended: { label: 'Asistió', text: 'ink', background: 'sunken' },
  open: { label: 'Hay lugar', text: 'mint', background: 'mintSoft' },
  full: { label: 'Lleno', text: 'lemon', background: 'lemonSoft' },
  past: { label: 'Pasada', text: 'inkSoft', background: 'neutralSoft' },
};

export function statusColors(
  status: BookingStatus,
  palette: Palette = colors,
): { text: string; background: string } {
  const appearance = STATUS_APPEARANCE[status];
  return { text: palette[appearance.text], background: palette[appearance.background] };
}
