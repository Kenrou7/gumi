import { Platform } from 'react-native';

import {
  acceptLegalDocuments,
  needsLegalAcceptance,
  type LegalAcceptance,
} from '@/features/legal/consent';
import { LEGAL_DOCUMENT_KINDS } from '@/features/legal/documents';
import type { TypedSupabaseClient } from '@/lib/supabase/client';

import type { AccessState } from './accessState';
import { normalizeEmail, type ProfileInput } from './validation';

/** Google needs OAuth credentials in Supabase: the button only works once the flag is on. */
export function isGoogleSignInAvailable(): boolean {
  return Platform.OS === 'web' && process.env.EXPO_PUBLIC_GOOGLE_AUTH_ENABLED === 'true';
}

function throwIfError(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}

/** Sends the 6-digit code; creates the account on first use. */
export async function sendLoginCode(client: TypedSupabaseClient, email: string): Promise<void> {
  const { error } = await client.auth.signInWithOtp({
    email: normalizeEmail(email),
    options: { shouldCreateUser: true },
  });
  throwIfError(error);
}

export async function verifyLoginCode(
  client: TypedSupabaseClient,
  email: string,
  code: string,
): Promise<void> {
  const { error } = await client.auth.verifyOtp({
    email: normalizeEmail(email),
    token: code,
    type: 'email',
  });
  throwIfError(error);
}

export async function signInWithGoogle(client: TypedSupabaseClient): Promise<void> {
  const { error } = await client.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: window.location.origin },
  });
  throwIfError(error);
}

export async function signOut(client: TypedSupabaseClient): Promise<void> {
  const { error } = await client.auth.signOut();
  throwIfError(error);
}

/** Decides what a signed-in user still needs: onboarding (profile + legal) or their area. */
export async function loadAccessState(
  client: TypedSupabaseClient,
  userId: string,
): Promise<AccessState> {
  const [profile, acceptances, role] = await Promise.all([
    client.from('profile').select('user_id').eq('user_id', userId).maybeSingle(),
    client.from('legal_acceptance').select('kind, version, accepted_at').eq('user_id', userId),
    client.rpc('my_role'),
  ]);
  throwIfError(profile.error);
  throwIfError(acceptances.error);
  throwIfError(role.error);

  const accepted: LegalAcceptance[] = (acceptances.data ?? []).flatMap((row) =>
    row.kind === 'terms' || row.kind === 'privacy'
      ? [{ kind: row.kind, version: row.version, acceptedAt: new Date(row.accepted_at) }]
      : [],
  );
  if (!profile.data || needsLegalAcceptance(accepted)) return { status: 'needsOnboarding' };
  return { status: 'ready', role: role.data === 'profe' ? 'profe' : 'alumno' };
}

/** First sign-in: stores the minimal profile and the acceptance of terms and privacy. */
export async function completeOnboarding(
  client: TypedSupabaseClient,
  userId: string,
  { fullName, phone }: ProfileInput,
  now: Date = new Date(),
): Promise<void> {
  const trimmedPhone = phone.trim();
  const { error: profileError } = await client.from('profile').upsert({
    user_id: userId,
    full_name: fullName.trim(),
    phone: trimmedPhone.length > 0 ? trimmedPhone : null,
  });
  throwIfError(profileError);

  const rows = acceptLegalDocuments(LEGAL_DOCUMENT_KINDS, now).map((acceptance) => ({
    user_id: userId,
    kind: acceptance.kind,
    version: acceptance.version,
    accepted_at: acceptance.acceptedAt.toISOString(),
  }));
  const { error: acceptanceError } = await client
    .from('legal_acceptance')
    .upsert(rows, { onConflict: 'user_id,kind,version', ignoreDuplicates: true });
  throwIfError(acceptanceError);
}
