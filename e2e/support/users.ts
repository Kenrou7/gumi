import type { Page } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';

import {
  SESSION_STORAGE_KEY,
  SUPABASE_PUBLISHABLE_KEY,
  SUPABASE_SECRET_KEY,
  SUPABASE_URL,
} from './env';

const options = { auth: { persistSession: false, autoRefreshToken: false } };

/**
 * Creates a confirmed user and signs it in without going through the email: the admin API
 * issues the 6-digit code, which is exchanged for a session. (The code-entry screen is
 * covered by unit tests; here the point is the booking flow.)
 */
export async function createSession(email: string) {
  const admin = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, options);
  const created = await admin.auth.admin.createUser({ email, email_confirm: true });
  if (created.error) throw created.error;
  return sessionFor(email);
}

/** A session for a user that already exists (signing in again, same as the code flow). */
async function sessionFor(email: string) {
  const admin = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, options);
  const link = await admin.auth.admin.generateLink({ type: 'magiclink', email });
  if (link.error) throw link.error;

  const anon = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, options);
  const verified = await anon.auth.verifyOtp({
    email,
    token: link.data.properties.email_otp,
    type: 'email',
  });
  if (verified.error || !verified.data.session) throw verified.error ?? new Error('no session');
  return verified.data.session;
}

/** Service-role client, to set up states the UI cannot reach (an acceptance of an old version). */
export function adminClient() {
  return createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, options);
}

/** The id of an existing user. */
export async function userIdOf(email: string): Promise<string> {
  return (await sessionFor(email)).user.id;
}

/** A fresh address per run: the local database is never reset between runs. */
export function uniqueEmail(role: string): string {
  return `e2e-${role}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@example.com`;
}

/** Signs an existing user in again on a fresh page, opening `path`. */
export async function signInAgain(page: Page, email: string, path: string): Promise<void> {
  const session = await sessionFor(email);
  await page.addInitScript(
    ([key, value]) => window.localStorage.setItem(key as string, value as string),
    [SESSION_STORAGE_KEY, JSON.stringify(session)],
  );
  await page.goto(path);
}

/** Opens `path` already signed in as a brand-new user (who still has to onboard). */
export async function signInAsNewUser(page: Page, email: string, path: string): Promise<void> {
  const session = await createSession(email);
  await page.addInitScript(
    ([key, value]) => window.localStorage.setItem(key as string, value as string),
    [SESSION_STORAGE_KEY, JSON.stringify(session)],
  );
  await page.goto(path);
}
