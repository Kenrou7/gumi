import type { TypedSupabaseClient } from '@/lib/supabase/client';
import { LEGAL_DOCUMENTS } from '@/features/legal/documents';

import {
  completeOnboarding,
  loadAccessState,
  sendLoginCode,
  signInWithPassword,
  verifyLoginCode,
} from './authApi';

type Result = { data?: unknown; error?: { message: string } | null };

/** Minimal chainable stand-in for the Supabase client: each table/rpc resolves to a fixed result. */
function fakeClient(tables: Record<string, Result>, role: Result = { data: 'alumno' }) {
  const upserts: { table: string; rows: unknown; options?: unknown }[] = [];
  const auth = {
    signInWithPassword: jest.fn().mockResolvedValue({ error: null }),
    signInWithOtp: jest.fn().mockResolvedValue({ error: null }),
    verifyOtp: jest.fn().mockResolvedValue({ error: null }),
  };
  const client = {
    auth,
    rpc: jest.fn().mockResolvedValue({ error: null, ...role }),
    from: (table: string) => {
      const result = { error: null, ...tables[table] };
      const chain = {
        select: () => chain,
        eq: () => chain,
        maybeSingle: () => Promise.resolve(result),
        upsert: (rows: unknown, options?: unknown) => {
          upserts.push({ table, rows, options });
          return Promise.resolve(result);
        },
        then: (resolve: (value: Result) => unknown) => resolve(result),
      };
      return chain;
    },
  };
  return { client: client as unknown as TypedSupabaseClient, auth, upserts };
}

const currentAcceptances = (['terms', 'privacy'] as const).map((kind) => ({
  kind,
  version: LEGAL_DOCUMENTS[kind].version,
  accepted_at: '2026-12-01T10:00:00Z',
}));

describe('login code', () => {
  it('sends the code to the normalized email, creating the account if needed', async () => {
    const { client, auth } = fakeClient({});
    await sendLoginCode(client, '  Ana@Gumi.test ');
    expect(auth.signInWithOtp).toHaveBeenCalledWith({
      email: 'ana@gumi.test',
      options: { shouldCreateUser: true },
    });
  });

  it('verifies as an email OTP', async () => {
    const { client, auth } = fakeClient({});
    await verifyLoginCode(client, 'ana@gumi.test', '123456');
    expect(auth.verifyOtp).toHaveBeenCalledWith({
      email: 'ana@gumi.test',
      token: '123456',
      type: 'email',
    });
  });

  it('surfaces Supabase errors', async () => {
    const { client, auth } = fakeClient({});
    auth.verifyOtp.mockResolvedValue({ error: { message: 'Token has expired or is invalid' } });
    await expect(verifyLoginCode(client, 'ana@gumi.test', '000000')).rejects.toThrow(/expired/);
  });
});

describe('password sign-in', () => {
  it('signs in with the normalized mail and the password as typed', async () => {
    const { client, auth } = fakeClient({});
    await signInWithPassword(client, ' Ana@Gumi.test ', ' Clave 123 ');
    expect(auth.signInWithPassword).toHaveBeenCalledWith({
      email: 'ana@gumi.test',
      password: ' Clave 123 ',
    });
  });

  it('surfaces Supabase errors', async () => {
    const { client, auth } = fakeClient({});
    auth.signInWithPassword.mockResolvedValue({ error: { message: 'Invalid login credentials' } });
    await expect(signInWithPassword(client, 'a@b.com', 'x')).rejects.toThrow(/Invalid/);
  });
});

describe('loadAccessState', () => {
  it('needs onboarding without a profile', async () => {
    const { client } = fakeClient({
      profile: { data: null },
      legal_acceptance: { data: currentAcceptances },
    });
    expect(await loadAccessState(client, 'u1')).toEqual({ status: 'needsOnboarding' });
  });

  it('is deactivated when the profile says so, before anything else', async () => {
    const { client } = fakeClient({
      profile: { data: { user_id: 'u1', deactivated_at: '2026-12-01T10:00:00Z' } },
      legal_acceptance: { data: [] },
    });
    expect(await loadAccessState(client, 'u1')).toEqual({ status: 'deactivated' });
  });

  it('needs onboarding when the legal documents were never accepted', async () => {
    const { client } = fakeClient({
      profile: { data: { user_id: 'u1' } },
      legal_acceptance: { data: [] },
    });
    expect(await loadAccessState(client, 'u1')).toEqual({ status: 'needsOnboarding' });
  });

  it('needs onboarding when only an old document version was accepted', async () => {
    const { client } = fakeClient({
      profile: { data: { user_id: 'u1' } },
      legal_acceptance: { data: currentAcceptances.map((row) => ({ ...row, version: 'vieja' })) },
    });
    expect(await loadAccessState(client, 'u1')).toEqual({ status: 'needsOnboarding' });
  });

  it.each(['alumno', 'profe'] as const)('is ready as %s', async (role) => {
    const { client } = fakeClient(
      { profile: { data: { user_id: 'u1' } }, legal_acceptance: { data: currentAcceptances } },
      { data: role },
    );
    expect(await loadAccessState(client, 'u1')).toEqual({ status: 'ready', role, area: role });
  });

  it('opens a teacher on the remembered student side, but never lifts a student', async () => {
    const { client: teacher } = fakeClient(
      { profile: { data: { user_id: 'u1' } }, legal_acceptance: { data: currentAcceptances } },
      { data: 'profe' },
    );
    expect(await loadAccessState(teacher, 'u1', 'alumno')).toEqual({
      status: 'ready',
      role: 'profe',
      area: 'alumno',
    });
    const { client: student } = fakeClient(
      { profile: { data: { user_id: 'u1' } }, legal_acceptance: { data: currentAcceptances } },
      { data: 'alumno' },
    );
    expect(await loadAccessState(student, 'u1', 'profe')).toEqual({
      status: 'ready',
      role: 'alumno',
      area: 'alumno',
    });
  });

  it('fails loudly when a query fails', async () => {
    const { client } = fakeClient({
      profile: { error: { message: 'boom' } },
      legal_acceptance: { data: [] },
    });
    await expect(loadAccessState(client, 'u1')).rejects.toThrow('boom');
  });
});

describe('completeOnboarding', () => {
  it('stores the trimmed name and both acceptances with the current versions', async () => {
    const { client, upserts } = fakeClient({ profile: {}, legal_acceptance: {} });
    const now = new Date('2026-12-10T15:00:00Z');

    await completeOnboarding(client, 'u1', { fullName: ' Ana Pérez ' }, now);

    expect(upserts[0]).toMatchObject({
      table: 'profile',
      rows: { user_id: 'u1', full_name: 'Ana Pérez' },
    });
    expect(upserts[1]?.rows).toEqual([
      {
        user_id: 'u1',
        kind: 'terms',
        version: LEGAL_DOCUMENTS.terms.version,
        accepted_at: now.toISOString(),
      },
      {
        user_id: 'u1',
        kind: 'privacy',
        version: LEGAL_DOCUMENTS.privacy.version,
        accepted_at: now.toISOString(),
      },
    ]);
  });

  it('does not record acceptances if the profile could not be saved', async () => {
    const { client, upserts } = fakeClient({ profile: { error: { message: 'nope' } } });
    await expect(completeOnboarding(client, 'u1', { fullName: 'Ana' })).rejects.toThrow('nope');
    expect(upserts.map((u) => u.table)).toEqual(['profile']);
  });
});
