// Copia la foto de Google de quien llama a nuestro almacenamiento (bucket "avatars") y la deja como
// foto de perfil. Corre en el servidor porque el navegador no puede bajarla (CORS) y porque la URL
// sale de la identidad de Google de la cuenta, nunca del cuerpo del pedido: no hay URL arbitraria
// que descargar (SSRF). Aun así solo se baja de hosts de fotos de Google, en https y con tope de
// tamaño. Sin `replace`, una foto propia nunca se pisa.
import { createClient } from 'npm:@supabase/supabase-js@2';

import {
  googlePhotoFromIdentities,
  isAcceptableJpeg,
  MAX_AVATAR_BYTES,
  shouldCopyGoogleAvatar,
} from './googleAvatar.ts';

const DOWNLOAD_TIMEOUT_MS = 8000;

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

type Download = { bytes: Uint8Array } | { failure: string };

async function download(url: string): Promise<Download> {
  // redirect "error": un redirect podría sacar la descarga del host de Google.
  const response = await fetch(url, {
    redirect: 'error',
    signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS),
  });
  if (!response.ok) return { failure: `status_${response.status}` };
  const declared = Number(response.headers.get('content-length') ?? 0);
  if (declared > MAX_AVATAR_BYTES) return { failure: 'too_big' };
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (isAcceptableJpeg(bytes)) return { bytes };
  return { failure: `not_jpeg_${response.headers.get('content-type') ?? 'unknown'}` };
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

  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  const { data: caller, error: authError } = await admin.auth.getUser(token);
  if (authError || !caller.user) return reply(401, { error: 'not_authenticated' });
  const userId = caller.user.id;

  const body = await req.json().catch(() => null);
  const replace = body?.replace === true;

  const photoUrl = googlePhotoFromIdentities(caller.user.identities);
  if (!photoUrl) return reply(200, { copied: false, reason: 'no_google_photo' });

  const { data: profile, error: profileError } = await admin
    .from('profile')
    .select('avatar_path')
    .eq('user_id', userId)
    .maybeSingle();
  if (profileError || !profile) {
    const detail = profileError?.message ?? 'no_profile_row';
    console.error('profile read failed', detail);
    return reply(500, { error: 'profile_failed', detail: detail.slice(0, 120) });
  }
  const previousPath: string | null = profile.avatar_path;
  if (!shouldCopyGoogleAvatar(previousPath !== null, replace)) {
    return reply(200, { copied: false, reason: 'has_own_photo' });
  }

  let downloaded: Download;
  try {
    downloaded = await download(photoUrl);
  } catch (cause) {
    console.error('google photo download failed', String(cause));
    return reply(502, { error: 'download_failed', detail: String(cause).slice(0, 120) });
  }
  if ('failure' in downloaded) {
    console.error('google photo rejected', downloaded.failure);
    return reply(502, { error: 'download_failed', detail: downloaded.failure });
  }
  const { bytes } = downloaded;

  const path = `${userId}/${Date.now()}.jpg`;
  const upload = await admin.storage.from('avatars').upload(path, bytes, {
    contentType: 'image/jpeg',
  });
  if (upload.error) {
    console.error('avatar upload failed', upload.error.message);
    return reply(500, { error: 'upload_failed' });
  }

  // Sin `replace` solo se escribe si sigue sin foto: si la persona subió una mientras tanto, gana.
  let update = admin.from('profile').update({ avatar_path: path }).eq('user_id', userId);
  if (!replace) update = update.is('avatar_path', null);
  const { data: updated, error: updateError } = await update.select('user_id');
  if (updateError || !updated || updated.length === 0) {
    await admin.storage.from('avatars').remove([path]);
    if (updateError) {
      console.error('profile update failed', updateError.message);
      return reply(500, { error: 'profile_failed', detail: updateError.message.slice(0, 120) });
    }
    return reply(200, { copied: false, reason: 'has_own_photo' });
  }

  if (previousPath) {
    const removed = await admin.storage.from('avatars').remove([previousPath]);
    if (removed.error) console.error('previous avatar remove failed', removed.error.message);
  }
  return reply(200, { copied: true, path });
});
