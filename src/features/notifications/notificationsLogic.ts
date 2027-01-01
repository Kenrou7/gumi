import type { Href } from 'expo-router';
import type Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';

import { homePathFor, type AccessState } from '@/features/auth/accessState';
import { formatSessionStart } from '@/features/schedule/scheduleLogic';

import type { AppNotification, NotificationKind } from './notificationsApi';

type IconName = ComponentProps<typeof Ionicons>['name'];

const ICONS: Record<NotificationKind, IconName> = {
  booking_confirmed: 'checkmark-circle',
  payment_rejected: 'close-circle',
  booking_released: 'time',
  booking_cancelled: 'calendar-clear',
  class_cancelled: 'calendar-clear',
  class_rescheduled: 'swap-horizontal',
  new_request: 'mail',
  student_cancelled: 'person-remove',
  credits_expiring: 'hourglass',
  credits_granted: 'add-circle',
  new_student: 'person-add',
  class_full: 'people',
};

export function iconFor(kind: NotificationKind): IconName {
  return ICONS[kind];
}

/** The class in words: "Alfarería (lun 14 dic 18:00)"; falls back when the class is unknown. */
function classLabel(n: AppNotification): string {
  const title = n.sessionTitle ?? 'la reserva';
  return n.sessionStartsAt ? `${title} (${formatSessionStart(n.sessionStartsAt)})` : title;
}

function creditsLabel(quantity: number | null): string {
  if (quantity === null) return 'créditos';
  return quantity === 1 ? '1 crédito' : `${quantity} créditos`;
}

/** "mar 20 ene": the date part of a formatted session start. */
function dayLabel(iso: string): string {
  return formatSessionStart(iso).split(' ').slice(0, 3).join(' ');
}

/** One sentence per notice, written for whoever receives it. */
export function notificationText(n: AppNotification): string {
  const where = classLabel(n);
  const who = n.actorName ?? 'Alguien';
  switch (n.kind) {
    case 'booking_confirmed':
      return `Tu reserva se confirmó: ${where}.`;
    case 'payment_rejected':
      return `Rechazaron tu pago para ${where}. Tu lugar no quedó reservado.`;
    case 'booking_released':
      return `Se liberó tu lugar en ${where} porque no se confirmó a tiempo.`;
    case 'booking_cancelled':
      return `${n.businessName} canceló tu reserva de ${where}.`;
    case 'class_cancelled':
      return `Se canceló ${where}. Si habías pagado con un crédito, te lo devolvimos.`;
    case 'class_rescheduled':
      return `Cambió el horario de ${where}.`;
    case 'new_request':
      return `${who} pidió lugar en ${where}: hay un pago para confirmar.`;
    case 'credits_expiring':
      return n.expiresAt
        ? `Tus créditos de ${n.businessName} vencen el ${dayLabel(n.expiresAt)}. Reservá antes para no perderlos.`
        : `Tus créditos de ${n.businessName} están por vencer.`;
    case 'credits_granted':
      return `${n.businessName} te cargó ${creditsLabel(n.quantity)}${n.note ? `: ${n.note}` : '.'}`;
    case 'new_student':
      return `${n.actorName ?? 'Alguien'} se sumó a ${n.businessName}.`;
    case 'class_full':
      return `Se llenó ${where}.`;
    case 'student_cancelled':
      return n.undone
        ? `${who} deshizo su reserva de ${where}.`
        : `${who} canceló su reserva de ${where}.`;
  }
}

/** Screen a notice opens: the teacher's requests, or the agenda of the account's side. */
export function notificationHref(kind: NotificationKind, access: AccessState): Href | null {
  if (kind === 'new_request') return '/comercio/solicitudes';
  if (kind === 'new_student') return '/comercio/clientes';
  return homePathFor(access);
}

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

/** "ahora", "hace 5 min", "hace 2 h", "hace 3 d", then the date. */
export function timeAgo(iso: string, now: Date): string {
  const elapsed = Math.max(0, now.getTime() - new Date(iso).getTime());
  if (elapsed < MINUTE_MS) return 'ahora';
  if (elapsed < HOUR_MS) return `hace ${Math.floor(elapsed / MINUTE_MS)} min`;
  if (elapsed < DAY_MS) return `hace ${Math.floor(elapsed / HOUR_MS)} h`;
  if (elapsed < 30 * DAY_MS) return `hace ${Math.floor(elapsed / DAY_MS)} d`;
  return formatSessionStart(iso).split(' ').slice(0, 3).join(' ');
}

/** Accessible name of the bell: the count is said out loud, not only drawn. */
export function bellLabel(unread: number): string {
  if (unread <= 0) return 'Avisos';
  return `Avisos, ${unread} sin leer`;
}
