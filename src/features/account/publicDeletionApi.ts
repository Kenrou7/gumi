import { verifyLoginCode } from '@/features/auth/authApi';
import { loadMyBusiness } from '@/features/business/businessApi';
import { loadMyBusinesses } from '@/features/myBusinesses/myBusinessesApi';
import type { TypedSupabaseClient } from '@/lib/supabase/client';

import { isBlockedByBusiness } from './accountLogic';

/** What the confirmation step needs to know about the account the code proved. */
export type DeletionContext = { email: string; blocked: boolean; upcomingBookings: number };

/**
 * Checks the code on the detached client (its session never reaches the app) and reads what the
 * warning shows: a teacher with an active business is blocked, like in Perfil.
 */
export async function verifyForDeletion(
  client: TypedSupabaseClient,
  email: string,
  code: string,
): Promise<DeletionContext> {
  await verifyLoginCode(client, email, code);
  const { data, error } = await client.auth.getUser();
  if (error || !data.user) throw new Error(error?.message ?? 'not_authenticated');
  const userId = data.user.id;

  const role = await client.rpc('my_role');
  if (role.error) throw new Error(role.error.message);
  const isTeacher = role.data === 'profe';
  const business = isTeacher ? await loadMyBusiness(client, userId) : null;
  // The count only refines the warning: without it the deletion still works.
  const upcomingBookings = await loadMyBusinesses(client)
    .then((rows) => rows.reduce((sum, row) => sum + row.upcomingBookings, 0))
    .catch((cause: unknown) => {
      console.error('No se pudieron contar las reservas', cause);
      return 0;
    });
  return {
    email: data.user.email ?? email,
    blocked: isBlockedByBusiness(isTeacher, business),
    upcomingBookings,
  };
}
