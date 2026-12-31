// Qué dice cada push. Lógica pura (sin Deno ni red) para probarla con jest. Las frases siguen a las
// de la campana (src/features/notifications/notificationsLogic.ts): lo mismo que se ve adentro de
// la app se ve en el dispositivo. El push nativo de las apps usa este mismo mensaje por otro canal.

/** Una fila de `claim_push_batch`: un aviso para un dispositivo. */
export type PushRow = {
  item_id: string;
  kind: string;
  channel: string;
  endpoint: string;
  p256dh: string | null;
  auth: string | null;
  business_name: string;
  session_title: string | null;
  session_starts_at: string | null;
  actor_name: string | null;
  data: { undone?: boolean; quantity?: number; note?: string | null; expires_at?: string } | null;
};

/** Lo que llega al dispositivo (el service worker lo muestra y abre `path` al tocarlo). */
export type PushMessage = {
  title: string;
  body: string;
  /** Pantalla de la app que abre el toque. */
  path: string;
  /** Un aviso con el mismo `tag` reemplaza al anterior en vez de apilarse. */
  tag: string;
  /** Segundos que el servicio de push guarda el aviso si el dispositivo está apagado. */
  ttlSeconds: number;
};

const TIME_ZONE = 'America/Argentina/Buenos_Aires';
const HOUR = 3600;

function format(iso: string, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat('es-AR', { timeZone: TIME_ZONE, hourCycle: 'h23', ...options })
    .format(new Date(iso))
    .replace(/[.,]/g, '');
}

/** "lun 14 dic 18:00" en hora de Buenos Aires, igual que la app. */
export function formatStart(iso: string): string {
  const day = format(iso, { weekday: 'short', day: 'numeric', month: 'short' });
  const time = format(iso, { hour: '2-digit', minute: '2-digit' });
  return `${day} ${time}`;
}

function classLabel(row: PushRow): string {
  const title = row.session_title ?? 'la reserva';
  return row.session_starts_at ? `${title} (${formatStart(row.session_starts_at)})` : title;
}

function creditsLabel(quantity: number | undefined): string {
  if (quantity === undefined) return 'créditos';
  return quantity === 1 ? '1 crédito' : `${quantity} créditos`;
}

function bodyFor(row: PushRow): string {
  const where = classLabel(row);
  const who = row.actor_name ?? 'Alguien';
  const data = row.data ?? {};
  switch (row.kind) {
    case 'booking_confirmed':
      return `Tu reserva se confirmó: ${where}.`;
    case 'payment_rejected':
      return `Rechazaron tu pago para ${where}. Tu lugar no quedó reservado.`;
    case 'booking_released':
      return `Se liberó tu lugar en ${where} porque no se confirmó a tiempo.`;
    case 'booking_cancelled':
      return `${row.business_name} canceló tu reserva de ${where}.`;
    case 'class_cancelled':
      return `Se canceló ${where}. Si habías pagado con un crédito, te lo devolvimos.`;
    case 'class_rescheduled':
      return `Cambió el horario de ${where}.`;
    case 'new_request':
      return `${who} pidió lugar en ${where}: hay un pago para confirmar.`;
    case 'credits_expiring':
      return data.expires_at
        ? `Tus créditos de ${row.business_name} vencen el ${formatStart(data.expires_at).split(' ').slice(0, 3).join(' ')}. Reservá antes para no perderlos.`
        : `Tus créditos de ${row.business_name} están por vencer.`;
    case 'credits_granted':
      return `${row.business_name} te cargó ${creditsLabel(data.quantity)}${data.note ? `: ${data.note}` : '.'}`;
    case 'new_student':
      return `${who} se sumó a ${row.business_name}.`;
    case 'class_full':
      return `Se llenó ${where}.`;
    case 'student_cancelled':
      return data.undone
        ? `${who} deshizo su reserva de ${where}.`
        : `${who} canceló su reserva de ${where}.`;
    default:
      // Un tipo de aviso nuevo sin frase todavía: mejor un push genérico que ninguno.
      return `Tenés un aviso nuevo en ${row.business_name}.`;
  }
}

function pathFor(kind: string): string {
  if (kind === 'new_request') return '/comercio/solicitudes';
  if (kind === 'new_student') return '/comercio/clientes';
  return '/avisos';
}

export function buildMessage(row: PushRow): PushMessage {
  if (row.kind === 'class_reminder') {
    const when = row.session_starts_at
      ? format(row.session_starts_at, { hour: '2-digit', minute: '2-digit' })
      : '';
    return {
      title: 'Tu reserva empieza en 30 minutos',
      body: `${row.session_title ?? 'Tu reserva'}${when ? ` · ${when}` : ''} · ${row.business_name}`,
      path: '/avisos',
      tag: `reminder-${row.item_id}`,
      // Después de que empieza ya no sirve.
      ttlSeconds: 30 * 60,
    };
  }
  return {
    title: row.business_name,
    body: bodyFor(row),
    path: pathFor(row.kind),
    tag: `notification-${row.item_id}`,
    ttlSeconds: HOUR,
  };
}
