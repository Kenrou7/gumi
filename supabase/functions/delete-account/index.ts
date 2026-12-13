// Elimina la cuenta de quien llama: anonimiza lo de negocio (RPC anonymize_user, en una transacción),
// borra sus fotos y, al final, el usuario de auth.users. Corre con la service role, que nunca sale
// del servidor. Es idempotente: si algo falla a mitad de camino se puede reintentar.
import { createClient } from 'npm:@supabase/supabase-js@2';

const CONFIRMATION = 'ELIMINAR';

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

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders });
  if (req.method !== 'POST') return reply(405, { error: 'method_not_allowed' });

  const url = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !serviceKey) return reply(500, { error: 'misconfigured' });
  const admin = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Quién llama: se valida el token de la sesión; nunca se confía en un id que venga en el cuerpo.
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  const { data: caller, error: authError } = await admin.auth.getUser(token);
  if (authError || !caller.user) return reply(401, { error: 'not_authenticated' });
  const userId = caller.user.id;

  const body = await req.json().catch(() => null);
  if (body?.confirmation !== CONFIRMATION) return reply(400, { error: 'confirmation_required' });

  const { error: anonymizeError } = await admin.rpc('anonymize_user', { p_user_id: userId });
  if (anonymizeError) {
    if (anonymizeError.message.includes('teacher_has_business')) {
      return reply(409, { error: 'teacher_has_business' });
    }
    console.error('anonymize_user failed', anonymizeError.message);
    return reply(500, { error: 'anonymize_failed' });
  }

  const photos = await admin.storage.from('avatars').list(userId);
  if (photos.error) {
    console.error('avatars list failed', photos.error.message);
    return reply(500, { error: 'avatars_failed' });
  }
  if (photos.data.length > 0) {
    const removed = await admin.storage
      .from('avatars')
      .remove(photos.data.map((file) => `${userId}/${file.name}`));
    if (removed.error) {
      console.error('avatars remove failed', removed.error.message);
      return reply(500, { error: 'avatars_failed' });
    }
  }

  const { error: deleteError } = await admin.auth.admin.deleteUser(userId);
  if (deleteError) {
    console.error('deleteUser failed', deleteError.message);
    return reply(500, { error: 'delete_failed' });
  }
  return reply(200, { ok: true });
});
