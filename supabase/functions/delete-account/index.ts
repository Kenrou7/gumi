// Elimina la cuenta de quien llama: anonimiza lo de negocio (RPC anonymize_user, en una transacción),
// borra sus fotos y, al final, el usuario de auth.users. Corre con la service role, que nunca sale
// del servidor. Es idempotente: si algo falla a mitad de camino se puede reintentar.
// Cada pedido deja un número de trámite (tabla account_deletion_request, Disp. 954/2025) que se
// devuelve y se manda por mail al de la cuenta.
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';

import { createRateLimiter } from '../_shared/rateLimiter.ts';
import { deletionMail, type DeletionMail, parseSource } from './deletionRequest.ts';

import {
  RESEND_CHECK_LIMIT,
  RESEND_CHECK_WINDOW_MS,
  RESEND_PROBE_BODY,
  classifyResendStatus,
} from './resendCheck.ts';

const CONFIRMATION = 'ELIMINAR';
const RESEND_URL = 'https://api.resend.com/emails';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function reply(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

type RequestStatus = 'completed' | 'blocked' | 'failed';

async function closeRequest(
  admin: SupabaseClient,
  id: number,
  fields: { status?: RequestStatus; email_sent?: boolean },
): Promise<void> {
  const { error } = await admin
    .from('account_deletion_request')
    .update({ ...fields, ...(fields.status ? { closed_at: new Date().toISOString() } : {}) })
    .eq('id', id);
  if (error) console.error('account_deletion_request update failed', error.message);
}

/** Borra todo lo de la persona. Devuelve el código de error, o null si quedó eliminada. */
async function eraseUser(admin: SupabaseClient, userId: string): Promise<string | null> {
  const { error: anonymizeError } = await admin.rpc('anonymize_user', { p_user_id: userId });
  if (anonymizeError) {
    if (anonymizeError.message.includes('teacher_has_business')) return 'teacher_has_business';
    console.error('anonymize_user failed', anonymizeError.message);
    return 'anonymize_failed';
  }

  const photos = await admin.storage.from('avatars').list(userId);
  if (photos.error) {
    console.error('avatars list failed', photos.error.message);
    return 'avatars_failed';
  }
  if (photos.data.length > 0) {
    const removed = await admin.storage
      .from('avatars')
      .remove(photos.data.map((file) => `${userId}/${file.name}`));
    if (removed.error) {
      console.error('avatars remove failed', removed.error.message);
      return 'avatars_failed';
    }
  }

  const { error: deleteError } = await admin.auth.admin.deleteUser(userId);
  if (deleteError) {
    console.error('deleteUser failed', deleteError.message);
    return 'delete_failed';
  }
  return null;
}

/** Manda la constancia por Resend. La cuenta ya se borró: si falla, se avisa y se loguea, nunca en silencio. */
async function sendMail(mail: DeletionMail): Promise<boolean> {
  const apiKey = Deno.env.get('RESEND_API_KEY');
  if (!apiKey) {
    console.error('RESEND_API_KEY missing: deletion mail not sent');
    return false;
  }
  try {
    const response = await fetch(RESEND_URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(mail),
    });
    if (response.ok) return true;
    console.error('deletion mail failed', response.status, await response.text());
  } catch (cause) {
    console.error('deletion mail failed', String(cause));
  }
  return false;
}

const resendCheckAllowed = createRateLimiter(RESEND_CHECK_LIMIT, RESEND_CHECK_WINDOW_MS);

/**
 * Prueba que RESEND_API_KEY autentica sin mandar ningún mail: le pide a Resend un mail sin campos
 * y mira cómo lo rechaza (ver resendCheck.ts). Con límite de pedidos y sin devolver nunca la clave.
 */
async function checkResendKey(): Promise<Response> {
  const apiKey = Deno.env.get('RESEND_API_KEY');
  if (!apiKey) return reply(500, { error: 'resend_key_missing' });
  if (!resendCheckAllowed('check')) return reply(429, { error: 'too_many_requests' });
  try {
    const response = await fetch(RESEND_URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: RESEND_PROBE_BODY,
    });
    const state = classifyResendStatus(response.status);
    if (state === 'valid') return reply(200, { resend_key: 'valid' });
    console.error('resend key check failed', response.status, await response.text());
    return reply(502, { error: `resend_${state}`, resend_status: response.status });
  } catch (cause) {
    console.error('resend key check failed', String(cause));
    return reply(502, { error: 'resend_unreachable' });
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders });
  if (req.method !== 'POST') return reply(405, { error: 'method_not_allowed' });

  const url = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !serviceKey) return reply(500, { error: 'misconfigured' });
  const admin = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const body = await req.json().catch(() => null);
  // Smoke del Deploy, sin sesión: solo prueba la clave de Resend, no toca ninguna cuenta.
  if (body?.check === 'resend') return checkResendKey();

  // Quién llama: se valida el token de la sesión; nunca se confía en un id que venga en el cuerpo.
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  const { data: caller, error: authError } = await admin.auth.getUser(token);
  if (authError || !caller.user) return reply(401, { error: 'not_authenticated' });
  const userId = caller.user.id;
  const email = caller.user.email ?? null;

  if (body?.confirmation !== CONFIRMATION) return reply(400, { error: 'confirmation_required' });
  const source = parseSource(body?.source);

  const { data: request, error: requestError } = await admin
    .from('account_deletion_request')
    .insert({ source })
    .select('id, ticket, created_at')
    .single();
  if (requestError || !request) {
    console.error('account_deletion_request insert failed', requestError?.message);
    return reply(500, { error: 'request_failed' });
  }

  const failure = await eraseUser(admin, userId);
  if (failure) {
    await closeRequest(admin, request.id, {
      status: failure === 'teacher_has_business' ? 'blocked' : 'failed',
    });
    return reply(failure === 'teacher_has_business' ? 409 : 500, { error: failure });
  }
  await closeRequest(admin, request.id, { status: 'completed' });

  const emailSent = email
    ? await sendMail(deletionMail(email, request.ticket, source, new Date(request.created_at)))
    : false;
  if (emailSent) await closeRequest(admin, request.id, { email_sent: true });
  return reply(200, { ok: true, ticket: request.ticket, emailSent });
});
