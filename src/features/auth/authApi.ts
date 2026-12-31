import { Platform } from 'react-native';

import {
  acceptLegalDocuments,
  needsLegalAcceptance,
  type LegalAcceptance,
} from '@/features/legal/consent';
import { LEGAL_DOCUMENT_KINDS } from '@/features/legal/documents';
import { HEALTH_PLEDGE, hasCurrentHealthPledge } from '@/features/legal/healthPledge';
import type { TypedSupabaseClient } from '@/lib/supabase/client';

import type { AccessState, Role } from './accessState';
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

/**
 * What GoTrue answers when the mail has no account (sign-ups are off for this call), or when that
 * account already got a code a moment ago: only existing accounts hit the per-mail wait, so
 * showing it would reveal who is registered too.
 */
const NEUTRAL_CODE_ERROR =
  /signups? not allowed|otp_disabled|user not found|rate|seconds|too many|over_email_send_rate_limit/i;

/**
 * Sends the 6-digit code only to an existing account (the public Botón de baja). A mail without
 * an account gets the same answer as one with it: the screen must not reveal who is registered.
 */
export async function sendExistingAccountCode(
  client: TypedSupabaseClient,
  email: string,
): Promise<void> {
  const { error } = await client.auth.signInWithOtp({
    email: normalizeEmail(email),
    options: { shouldCreateUser: false },
  });
  if (!error) return;
  const detail = `${error.message} ${(error as { code?: string }).code ?? ''}`;
  if (!NEUTRAL_CODE_ERROR.test(detail)) throw new Error(error.message);
  // Not shown to the person (it would reveal the account), but never silent either.
  console.warn('Botón de baja: el código no se mandó', detail);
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

export async function signInWithPassword(
  client: TypedSupabaseClient,
  email: string,
  password: string,
): Promise<void> {
  const { error } = await client.auth.signInWithPassword({
    email: normalizeEmail(email),
    password,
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

/** Decides what a signed-in user still needs: onboarding (profile + legal) or their role. */
export async function loadAccessState(
  client: TypedSupabaseClient,
  userId: string,
): Promise<AccessState> {
  const [profile, acceptances, role] = await Promise.all([
    client.from('profile').select('user_id, deactivated_at').eq('user_id', userId).maybeSingle(),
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
  if (profile.data?.deactivated_at) return { status: 'deactivated' };
  const accountRole: Role = role.data === 'profe' ? 'profe' : 'alumno';
  // Owners also pledge not to handle health data (asked again whenever the pledge changes).
  const pledgeRequired = accountRole === 'profe' && !hasCurrentHealthPledge(acceptances.data ?? []);
  if (!profile.data) return { status: 'needsOnboarding' };
  if (needsLegalAcceptance(accepted) || pledgeRequired) {
    return { status: 'ready', role: accountRole, legalPending: { pledgeRequired } };
  }
  return { status: 'ready', role: accountRole };
}

/** First sign-in: stores the minimal profile and the acceptance of terms and privacy. */
export async function completeOnboarding(
  client: TypedSupabaseClient,
  userId: string,
  { fullName }: ProfileInput,
  now: Date = new Date(),
): Promise<void> {
  // The phone is asked later, when a feature needs it (e.g. WhatsApp reminders).
  const { error: profileError } = await client.from('profile').upsert({
    user_id: userId,
    full_name: fullName.trim(),
  });
  throwIfError(profileError);
  await saveAcceptances(client, legalRows(userId, now));
}

type AcceptanceRow = { user_id: string; kind: string; version: string; accepted_at: string };

async function saveAcceptances(client: TypedSupabaseClient, rows: AcceptanceRow[]): Promise<void> {
  const { error } = await client
    .from('legal_acceptance')
    .upsert(rows, { onConflict: 'user_id,kind,version', ignoreDuplicates: true });
  throwIfError(error);
}

function legalRows(userId: string, now: Date): AcceptanceRow[] {
  return acceptLegalDocuments(LEGAL_DOCUMENT_KINDS, now).map((acceptance) => ({
    user_id: userId,
    kind: acceptance.kind,
    version: acceptance.version,
    accepted_at: acceptance.acceptedAt.toISOString(),
  }));
}

/** Records the owner's pledge of not handling health data, with the current version and date. */
export async function acceptHealthPledge(
  client: TypedSupabaseClient,
  userId: string,
  now: Date = new Date(),
): Promise<void> {
  await saveAcceptances(client, [
    {
      user_id: userId,
      kind: HEALTH_PLEDGE.kind,
      version: HEALTH_PLEDGE.version,
      accepted_at: now.toISOString(),
    },
  ]);
}

/** Someone who already has a profile accepts the updated texts (and the pledge, if they own a business). */
export async function reacceptLegal(
  client: TypedSupabaseClient,
  userId: string,
  { pledge }: { pledge: boolean },
  now: Date = new Date(),
): Promise<void> {
  await saveAcceptances(client, legalRows(userId, now));
  if (pledge) await acceptHealthPledge(client, userId, now);
}
