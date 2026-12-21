import { FunctionsHttpError } from '@supabase/supabase-js';

import { normalizeEmail } from '@/features/auth/validation';
import type { TypedSupabaseClient } from '@/lib/supabase/client';

import type { FeedbackContext, FeedbackKind } from './feedbackLogic';

/** Sends a 6-digit code to the new mail; the change only applies once it is confirmed. */
export async function requestEmailChange(
  client: TypedSupabaseClient,
  newEmail: string,
): Promise<void> {
  const { error } = await client.auth.updateUser({ email: normalizeEmail(newEmail) });
  if (error) throw new Error(error.message);
}

export async function confirmEmailChange(
  client: TypedSupabaseClient,
  newEmail: string,
  code: string,
): Promise<void> {
  const { error } = await client.auth.verifyOtp({
    email: normalizeEmail(newEmail),
    token: code,
    type: 'email_change',
  });
  if (error) throw new Error(error.message);
}

/** Metadata key marking that the person chose a password (GoTrue can't tell us: code accounts get a random one). */
export const HAS_PASSWORD_KEY = 'has_password';

/** Mails a 6-digit code that proves who is at the keyboard before the password changes. */
export async function requestPasswordCode(client: TypedSupabaseClient): Promise<void> {
  const { error } = await client.auth.reauthenticate();
  if (error) throw new Error(error.message);
}

/**
 * Sets (or replaces) the password; the server checks the code (nonce) and the password rules.
 * The metadata flag is only a hint for the button label ("Crear" vs "Cambiar"), never a permission.
 */
export async function savePassword(
  client: TypedSupabaseClient,
  password: string,
  code: string,
): Promise<void> {
  const { error } = await client.auth.updateUser({
    password,
    nonce: code,
    data: { [HAS_PASSWORD_KEY]: true },
  });
  if (error) throw new Error(error.message);
}

/** Pauses the account: cancels future bookings (credits come back). Returns how many it cancelled. */
export async function deactivateAccount(client: TypedSupabaseClient): Promise<number> {
  const { data, error } = await client.rpc('deactivate_my_account');
  if (error) throw new Error(error.message);
  return data ?? 0;
}

/** Where the deletion was asked from: Perfil, or the public buttons (Disp. 954/2025). */
export type DeletionSource = 'perfil' | 'baja' | 'arrepentimiento';

/** The proof of the deletion: the ticket number, and whether it also went by mail. */
export type DeletionReceipt = { ticket: string | null; emailSent: boolean };

function toReceipt(data: unknown): DeletionReceipt {
  const body = (data ?? {}) as { ticket?: unknown; emailSent?: unknown };
  return {
    ticket: typeof body.ticket === 'string' ? body.ticket : null,
    emailSent: body.emailSent === true,
  };
}

/**
 * Deletes the account for good (anonymizing what the businesses keep). The Edge Function does it
 * with the service role and checks the typed word too. Throws the function's error code.
 */
export async function deleteAccount(
  client: TypedSupabaseClient,
  confirmation: string,
  source: DeletionSource = 'perfil',
): Promise<DeletionReceipt> {
  const { data, error } = await client.functions.invoke('delete-account', {
    body: { confirmation, source },
  });
  if (!error) return toReceipt(data);
  if (error instanceof FunctionsHttpError) {
    const detail = (await (error.context as Response).json().catch(() => null)) as {
      error?: unknown;
    } | null;
    if (typeof detail?.error === 'string') throw new Error(detail.error);
  }
  throw new Error(error.message);
}

/** Everything the app keeps about the logged-in person (right of access, Ley 25.326). */
export async function exportMyData(client: TypedSupabaseClient): Promise<unknown> {
  const { data, error } = await client.rpc('export_my_data');
  if (error) throw new Error(error.message);
  return data;
}

/** Stores a problem report or suggestion. The table is write-only for clients (RLS); the daily limit is a trigger. */
export async function sendFeedback(
  client: TypedSupabaseClient,
  userId: string,
  feedback: { kind: FeedbackKind; message: string; contactOk: boolean; context: FeedbackContext },
): Promise<void> {
  const { error } = await client.from('feedback').insert({
    user_id: userId,
    kind: feedback.kind,
    message: feedback.message.trim(),
    contact_ok: feedback.contactOk,
    context: feedback.context,
  });
  if (error) throw new Error(error.message);
}

/** Undoes the pause: the account is visible again (cancelled bookings stay cancelled). */
export async function reactivateAccount(client: TypedSupabaseClient): Promise<void> {
  const { error } = await client.rpc('reactivate_my_account');
  if (error) throw new Error(error.message);
}

/** Ends every session of the account (all devices), this one included. */
export async function signOutEverywhere(client: TypedSupabaseClient): Promise<void> {
  const { error } = await client.auth.signOut({ scope: 'global' });
  if (error) throw new Error(error.message);
}

/** Goes to Google and comes back to `returnTo` with the identity linked to this account. */
export async function linkGoogle(client: TypedSupabaseClient, returnTo: string): Promise<void> {
  const { error } = await client.auth.linkIdentity({
    provider: 'google',
    options: { redirectTo: returnTo },
  });
  if (error) throw new Error(error.message);
}

export async function unlinkGoogle(client: TypedSupabaseClient): Promise<void> {
  const { data, error } = await client.auth.getUserIdentities();
  if (error) throw new Error(error.message);
  const google = data.identities.find((identity) => identity.provider === 'google');
  if (!google) return;
  const { error: unlinkError } = await client.auth.unlinkIdentity(google);
  if (unlinkError) throw new Error(unlinkError.message);
}

export async function loadProfileName(
  client: TypedSupabaseClient,
  userId: string,
): Promise<string> {
  const { data, error } = await client
    .from('profile')
    .select('full_name')
    .eq('user_id', userId)
    .single();
  if (error) throw new Error(error.message);
  return data.full_name;
}

export type ProfileBadge = { fullName: string; avatarPath: string | null };

/** Name and photo for the navigation bar's Perfil item. */
export async function loadProfileBadge(
  client: TypedSupabaseClient,
  userId: string,
): Promise<ProfileBadge> {
  const { data, error } = await client
    .from('profile')
    .select('full_name, avatar_path')
    .eq('user_id', userId)
    .single();
  if (error) throw new Error(error.message);
  return { fullName: data.full_name, avatarPath: data.avatar_path };
}

export async function updateProfileName(
  client: TypedSupabaseClient,
  userId: string,
  fullName: string,
): Promise<void> {
  const { error } = await client
    .from('profile')
    .update({ full_name: fullName.trim() })
    .eq('user_id', userId);
  if (error) throw new Error(error.message);
}

/** `staffPhone` is empty when the person uses the same phone as a teacher. */
export type ProfileContact = { phone: string; staffPhone: string };

export async function loadProfileContact(
  client: TypedSupabaseClient,
  userId: string,
): Promise<ProfileContact> {
  const { data, error } = await client
    .from('profile')
    .select('phone, staff_phone')
    .eq('user_id', userId)
    .single();
  if (error) throw new Error(error.message);
  return { phone: data.phone ?? '', staffPhone: data.staff_phone ?? '' };
}

/** Empty fields are stored as null. Phones must already be in the canonical "+54 9 …" format. */
export async function updateProfileContact(
  client: TypedSupabaseClient,
  userId: string,
  contact: ProfileContact,
): Promise<void> {
  const { error } = await client
    .from('profile')
    .update({
      phone: contact.phone.trim() || null,
      staff_phone: contact.staffPhone.trim() || null,
    })
    .eq('user_id', userId);
  if (error) throw new Error(error.message);
}
