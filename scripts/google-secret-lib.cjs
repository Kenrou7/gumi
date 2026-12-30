// Lógica pura de la prueba del secret de Google (sin red), para poder testearla con jest.
// Se pide un token con un código inventado: Google primero autentica al cliente (id + secret) y
// recién después mira el código, así que la respuesta dice si la clave sirve sin iniciar sesión.

/** Pedido de token de Google con un código que nunca existió. */
function tokenRequestBody({ clientId, clientSecret, redirectUri }) {
  return new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    code: 'codigo-inventado-por-el-deploy',
    grant_type: 'authorization_code',
    redirect_uri: redirectUri,
  });
}

/**
 * @returns {{ state: 'valid' | 'bad_client' | 'redirect_mismatch' | 'unexpected', error: string }}
 *   valid: invalid_grant (el cliente pasó, el código inventado no); bad_client: invalid_client (id
 *   o secret mal); redirect_mismatch: la URL de retorno no está autorizada, no es culpa de la
 *   clave; unexpected: cualquier otra cosa, que no prueba nada.
 */
function classifyGoogleAnswer(body) {
  const error = typeof body?.error === 'string' ? body.error : '';
  if (error === 'invalid_grant') return { state: 'valid', error };
  if (error === 'invalid_client') return { state: 'bad_client', error };
  if (error === 'redirect_uri_mismatch') return { state: 'redirect_mismatch', error };
  return { state: 'unexpected', error };
}

module.exports = { tokenRequestBody, classifyGoogleAnswer };
