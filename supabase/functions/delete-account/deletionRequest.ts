// Lógica pura del pedido de baja (sin APIs de Deno, para poder testearla con jest).

/** Desde dónde se pidió la baja: Perfil (con sesión) o los botones públicos (Disp. 954/2025). */
export type DeletionSource = 'perfil' | 'baja' | 'arrepentimiento';

const SOURCES: readonly DeletionSource[] = ['perfil', 'baja', 'arrepentimiento'];

/** Lo que no se reconoce cuenta como Perfil (el pedido de siempre, que no manda `source`). */
export function parseSource(raw: unknown): DeletionSource {
  return SOURCES.find((source) => source === raw) ?? 'perfil';
}

export const MAIL_FROM = 'Gumi <no-responder@gumi.ar>';

export type DeletionMail = { from: string; to: string; subject: string; text: string };

/** Fecha y hora de Buenos Aires, como la ve la persona ("21/12/2026 18:05"). */
export function formatArgentinaDateTime(date: Date): string {
  return new Intl.DateTimeFormat('es-AR', {
    timeZone: 'America/Argentina/Buenos_Aires',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

/** La constancia que se manda al mail de la cuenta, con el número de trámite. */
export function deletionMail(
  to: string,
  ticket: string,
  source: DeletionSource,
  at: Date,
): DeletionMail {
  const what =
    source === 'arrepentimiento'
      ? 'Recibimos tu pedido de arrepentimiento y eliminamos tu cuenta de Gumi.'
      : 'Recibimos tu pedido de baja y eliminamos tu cuenta de Gumi.';
  return {
    from: MAIL_FROM,
    to,
    subject: `Eliminamos tu cuenta de Gumi (trámite ${ticket})`,
    text: [
      'Hola,',
      '',
      what,
      '',
      `Número de trámite: ${ticket}`,
      `Fecha: ${formatArgentinaDateTime(at)}`,
      '',
      'Borramos tu nombre, mail, teléfono y foto. Las reservas y movimientos de créditos que los comercios necesitan para su historial quedan sin identificarte, como "Alumno eliminado". Los créditos que no usaste se pierden.',
      '',
      // El remitente no recibe respuestas: el contacto está en la Política de privacidad.
      'Si tenés un reclamo, escribinos al mail de contacto que figura en https://gumi.ar/privacidad con este número de trámite.',
      '',
      'Gumi',
    ].join('\n'),
  };
}
