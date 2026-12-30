// Manda los avisos pendientes como web push. La despierta la base (pg_net) apenas nace un aviso y
// cada minuto si hay recordatorios; no recibe datos: lo único que hace es pedir el lote a la base
// (`claim_push_batch`, que lo marca como enviado) y mandarlo. Por eso no pide JWT
// (`verify_jwt = false` en supabase/config.jsonc): quien la llame de más solo la hace repasar una
// cola vacía. Las claves VAPID son los secrets VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY y VAPID_SUBJECT.
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

import { deliver, type Sender } from './pushDelivery.ts';
import type { PushRow } from './pushMessage.ts';

function reply(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return reply(405, { error: 'method_not_allowed' });

  const url = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const subject = Deno.env.get('VAPID_SUBJECT');
  const publicKey = Deno.env.get('VAPID_PUBLIC_KEY');
  const privateKey = Deno.env.get('VAPID_PRIVATE_KEY');
  if (!url || !serviceKey || !subject || !publicKey || !privateKey) {
    console.error('send-push misconfigured: missing secrets');
    return reply(500, { error: 'misconfigured' });
  }
  try {
    webpush.setVapidDetails(subject, publicKey, privateKey);
  } catch (cause) {
    // A key pasted with a stray space or the wrong subject: fail loudly, not as an empty queue.
    console.error('send-push misconfigured: bad VAPID details', (cause as Error).message);
    return reply(500, { error: 'misconfigured' });
  }
  // Smoke del Deploy: devuelve la clave pública con la que arrancó la función, para compararla con la
  // que usa la web (EXPO_PUBLIC_VAPID_PUBLIC_KEY). Es pública por diseño; no toca la cola.
  const body = await req.json().catch(() => null);
  if (body?.check === 'vapid') return reply(200, { vapid_public_key: publicKey });

  const admin = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data, error } = await admin.rpc('claim_push_batch');
  if (error) {
    console.error('claim_push_batch failed', error.message);
    return reply(500, { error: 'claim_failed' });
  }
  const rows = (data ?? []) as PushRow[];
  if (rows.length === 0) return reply(200, { sent: 0 });

  const send: Sender = async (row, message) => {
    // Hoy solo existe el canal web; el push nativo de las apps suma el suyo acá.
    if (row.channel !== 'web' || !row.p256dh || !row.auth) return { ok: false };
    try {
      await webpush.sendNotification(
        { endpoint: row.endpoint, keys: { p256dh: row.p256dh, auth: row.auth } },
        JSON.stringify({
          title: message.title,
          body: message.body,
          path: message.path,
          tag: message.tag,
        }),
        { TTL: message.ttlSeconds, urgency: 'high' },
      );
      return { ok: true };
    } catch (cause) {
      return { ok: false, statusCode: (cause as { statusCode?: number }).statusCode };
    }
  };

  const report = await deliver(rows, send);
  if (report.expired.length > 0) {
    const { error: deleteError } = await admin.rpc('delete_push_subscriptions', {
      p_endpoints: report.expired,
    });
    if (deleteError) console.error('delete_push_subscriptions failed', deleteError.message);
  }
  return reply(200, { sent: report.sent, failed: report.failed, expired: report.expired.length });
});
