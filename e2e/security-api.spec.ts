/// <reference types="node" />
import { createHmac, randomBytes } from 'node:crypto';

import { expect, test } from '@playwright/test';

import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY, SUPABASE_URL } from './support/env';
import { createSession, uniqueEmail } from './support/users';

/**
 * Security of the API as an attacker sees it: only the publishable key (public by design)
 * plus hand-made tokens. Runs against the local Supabase, no browser involved.
 */

/** RPCs meant for visitors without a session; every other one must refuse them. */
const PUBLIC_RPCS = new Set([
  'get_public_business',
  'get_public_prices',
  'get_public_schedule',
  'is_slug_available',
  'list_business_tags',
  'list_public_businesses',
]);

const NIL_UUID = '00000000-0000-0000-0000-000000000000';
/** The fixed dev secret every `supabase start` uses; fine for forging tokens against a local stack. */
const LOCAL_DEV_JWT_SECRET = 'super-secret-jwt-token-with-at-least-32-characters-long';

const b64 = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');

function signJwt(payload: object, secret: string): string {
  const body = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64(payload)}`;
  return `${body}.${createHmac('sha256', secret).update(body).digest('base64url')}`;
}

async function api(path: string, init: RequestInit = {}, token?: string) {
  return fetch(`${SUPABASE_URL}${path}`, {
    ...init,
    headers: {
      apikey: SUPABASE_PUBLISHABLE_KEY,
      'content-type': 'application/json',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
  });
}

/** Table and RPC names come from the live schema, so a new one is covered without touching this file. */
async function schemaNames() {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/`, {
    headers: { apikey: SUPABASE_SECRET_KEY, accept: 'application/openapi+json' },
  });
  expect(res.ok).toBe(true);
  const spec = (await res.json()) as { paths: Record<string, unknown> };
  const paths = Object.keys(spec.paths).filter((p) => p !== '/');
  return {
    tables: paths.filter((p) => !p.startsWith('/rpc/')).map((p) => p.slice(1)),
    rpcs: paths.filter((p) => p.startsWith('/rpc/')).map((p) => p.slice(5)),
  };
}

/** A response that leaks nothing: an error status, or a success with no rows. */
async function expectNoRows(res: Response, what: string) {
  if (!res.ok) return;
  expect(await res.json(), what).toEqual([]);
}

test.describe('sin sesión (solo la clave pública)', () => {
  test('el esquema expone tablas y funciones (si no, el resto no prueba nada)', async () => {
    const { tables, rpcs } = await schemaNames();
    expect(tables.length).toBeGreaterThan(5);
    expect(rpcs.length).toBeGreaterThan(5);
  });

  test('ninguna tabla de public devuelve filas', async () => {
    const { tables } = await schemaNames();
    for (const table of tables) {
      await expectNoRows(await api(`/rest/v1/${table}?select=*&limit=5`), `SELECT en ${table}`);
    }
  });

  test('ninguna tabla de public acepta escrituras', async () => {
    const { tables } = await schemaNames();
    for (const table of tables) {
      const insert = await api(`/rest/v1/${table}`, { method: 'POST', body: '{}' });
      expect(insert.ok, `INSERT en ${table}`).toBe(false);
      const returning = { prefer: 'return=representation' };
      const update = await api(`/rest/v1/${table}?id=eq.${NIL_UUID}`, {
        method: 'PATCH',
        body: '{}',
        headers: returning,
      });
      await expectNoRows(update, `UPDATE en ${table}`);
      const del = await api(`/rest/v1/${table}?id=eq.${NIL_UUID}`, {
        method: 'DELETE',
        headers: returning,
      });
      await expectNoRows(del, `DELETE en ${table}`);
    }
  });

  test('las funciones que no son públicas rechazan al visitante', async () => {
    const { rpcs } = await schemaNames();
    for (const rpc of rpcs.filter((name) => !PUBLIC_RPCS.has(name))) {
      const res = await api(`/rest/v1/rpc/${rpc}`, { method: 'POST', body: '{}' });
      // 401/403/404: sin permiso o ni visible; nunca un error de la propia lógica.
      expect([401, 403, 404], `rpc ${rpc} sin sesión (status ${res.status})`).toContain(res.status);
    }
  });

  test('Storage no lista buckets ni baja archivos', async () => {
    const buckets = await api('/storage/v1/bucket');
    if (buckets.ok) expect(await buckets.json()).toEqual([]);
    const file = await api('/storage/v1/object/authenticated/privado/archivo.png');
    expect(file.ok).toBe(false);
  });
});

test.describe('JWT armados a mano', () => {
  const now = Math.floor(Date.now() / 1000);
  const claims = { aud: 'authenticated', role: 'authenticated', iat: now - 60, exp: now + 3600 };
  const wrongKey = randomBytes(32).toString('hex');

  const probe = (token: string) => api('/rest/v1/profile?select=*&limit=5', {}, token);

  async function expectRejected(token: string) {
    expect((await probe(token)).status).toBe(401);
    // Also on a function that only signed-in users may call.
    const rpc = await api('/rest/v1/rpc/my_role', { method: 'POST', body: '{}' }, token);
    expect(rpc.ok).toBe(false);
  }

  test('vencido', async () => {
    const token = signJwt({ ...claims, sub: NIL_UUID, exp: now - 3600 }, LOCAL_DEV_JWT_SECRET);
    await expectRejected(token);
  });

  test('firmado con otra clave', async () => {
    await expectRejected(signJwt({ ...claims, sub: NIL_UUID }, wrongKey));
  });

  test('con alg none', async () => {
    const token = `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ ...claims, sub: NIL_UUID })}.`;
    await expectRejected(token);
  });

  test('con role service_role firmado con otra clave', async () => {
    await expectRejected(signJwt({ ...claims, role: 'service_role', sub: NIL_UUID }, wrongKey));
  });

  test('de un usuario real con sub y role cambiados a mano (firma vieja)', async () => {
    const victim = await createSession(uniqueEmail('victima'));
    const [header, , signature] = victim.access_token.split('.');
    const forgedPayload = b64({ ...claims, sub: NIL_UUID, role: 'service_role' });
    await expectRejected(`${header}.${forgedPayload}.${signature}`);
  });

  test('el token legítimo sí funciona (el rechazo de arriba no es un error de armado)', async () => {
    const session = await createSession(uniqueEmail('legitimo'));
    expect((await probe(session.access_token)).status).toBe(200);
  });
});
