// Lógica pura de la prueba de la clave de Resend (sin APIs de Deno, para poder testearla con jest).

/** Pedido que Resend siempre rechaza por faltarle campos: prueba la clave sin mandar ningún mail. */
export const RESEND_PROBE_BODY = '{}';

/** Pruebas por hora y por worker: el smoke corre una vez por Deploy y una por día. */
export const RESEND_CHECK_LIMIT = 5;
export const RESEND_CHECK_WINDOW_MS = 3_600_000;

export type ResendKeyState = 'valid' | 'rejected' | 'unexpected';

/**
 * Qué dice Resend de la clave al recibir un mail sin campos: 422 (faltan campos) quiere decir que
 * la clave pasó la autenticación y el pedido recién falló en la validación, así que no se mandó
 * nada; 401/403 es una clave inválida o revocada; cualquier otra cosa no prueba nada.
 */
export function classifyResendStatus(status: number): ResendKeyState {
  if (status === 422) return 'valid';
  if (status === 401 || status === 403) return 'rejected';
  return 'unexpected';
}
