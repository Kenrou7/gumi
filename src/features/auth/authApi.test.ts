import type { TypedSupabaseClient } from '@/lib/supabase/client';
import { LEGAL_DOCUMENTS } from '@/features/legal/documents';
import { HEALTH_PLEDGE } from '@/features/legal/healthPledge';

import {
  acceptHealthPledge,
  completeOnboarding,
  reacceptLegal,
  loadAccessState,
  sendExistingAccountCode,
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

  it('sends the deletion code without creating an account', async () => {
    const { client, auth } = fakeClient({});
    await sendExistingAccountCode(client, ' Ana@Gumi.test');
    expect(auth.signInWithOtp).toHaveBeenCalledWith({
      email: 'ana@gumi.test',
      options: { shouldCreateUser: false },
    });
  });

  describe('never reveals whether the mail has an account', () => {
    beforeEach(() => jest.spyOn(console, 'warn').mockImplementation(() => undefined));
    afterEach(() => jest.restoreAllMocks());

    it.each([
      ['no account', { message: 'Signups not allowed for otp', code: 'otp_disabled' }],
      [
        'the per-mail wait, which only existing accounts hit',
        { message: 'For security purposes, you can only request this after 5 seconds' },
      ],
    ])('answers the same for %s, and logs it', async (_case, error) => {
      const { client, auth } = fakeClient({});
      auth.signInWithOtp.mockResolvedValue({ error });
      await expect(sendExistingAccountCode(client, 'x@gumi.test')).resolves.toBeUndefined();
      expect(console.warn).toHaveBeenCalled();
    });
  });

  it('still reports any other failure', async () => {
    const { client, auth } = fakeClient({});
    auth.signInWithOtp.mockResolvedValue({ error: { message: 'Failed to fetch' } });
    await expect(sendExistingAccountCode(client, 'ana@gumi.test')).rejects.toThrow(/fetch/);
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
    expect(await loadAccessState(client, 'u1')).toEqual({
      status: 'needsOnboarding',
      hasProfile: false,
      pledgeRequired: false,
    });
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
    expect(await loadAccessState(client, 'u1')).toEqual({
      status: 'needsOnboarding',
      hasProfile: true,
      pledgeRequired: false,
    });
  });

  it('needs onboarding when only an old document version was accepted', async () => {
    const { client } = fakeClient({
      profile: { data: { user_id: 'u1' } },
      legal_acceptance: { data: currentAcceptances.map((row) => ({ ...row, version: 'vieja' })) },
    });
    expect(await loadAccessState(client, 'u1')).toEqual({
      status: 'needsOnboarding',
      hasProfile: true,
      pledgeRequired: false,
    });
  });

  it('asks an owner for the health-data pledge even if the texts are up to date', async () => {
    const { client } = fakeClient(
      { profile: { data: { user_id: 'u1' } }, legal_acceptance: { data: currentAcceptances } },
      { data: 'profe' },
    );
    expect(await loadAccessState(client, 'u1')).toEqual({
      status: 'needsOnboarding',
      hasProfile: true,
      pledgeRequired: true,
    });
  });

  it('asks the owner again when the pledge was accepted in an older version', async () => {
    const old = { kind: HEALTH_PLEDGE.kind, version: 'vieja', accepted_at: '2026-12-01T10:00:00Z' };
    const { client } = fakeClient(
      {
        profile: { data: { user_id: 'u1' } },
        legal_acceptance: { data: [...currentAcceptances, old] },
      },
      { data: 'profe' },
    );
    expect(await loadAccessState(client, 'u1')).toMatchObject({ pledgeRequired: true });
  });

  it('is ready as a student without any pledge', async () => {
    const { client } = fakeClient(
      { profile: { data: { user_id: 'u1' } }, legal_acceptance: { data: currentAcceptances } },
      { data: 'alumno' },
    );
    expect(await loadAccessState(client, 'u1')).toEqual({ status: 'ready', role: 'alumno' });
  });

  it('is ready as an owner who accepted the current pledge', async () => {
    const pledge = {
      kind: HEALTH_PLEDGE.kind,
      version: HEALTH_PLEDGE.version,
      accepted_at: '2026-12-21T10:00:00Z',
    };
    const { client } = fakeClient(
      {
        profile: { data: { user_id: 'u1' } },
        legal_acceptance: { data: [...currentAcceptances, pledge] },
      },
      { data: 'profe' },
    );
    expect(await loadAccessState(client, 'u1')).toEqual({ status: 'ready', role: 'profe' });
  });

  it('fails loudly when a query fails', async () => {
    const { client } = fakeClient({
      profile: { error: { message: 'boom' } },
      legal_acceptance: { data: [] },
    });
    await expect(loadAccessState(client, 'u1')).rejects.toThrow('boom');
  });
});

describe('reacceptLegal and acceptHealthPledge', () => {
  const now = new Date('2026-12-21T15:00:00Z');

  it('re-accepts the texts without touching the profile, and adds the pledge for owners', async () => {
    const { client, upserts } = fakeClient({ legal_acceptance: {} });

    await reacceptLegal(client, 'u1', { pledge: true }, now);

    expect(upserts.map((u) => u.table)).toEqual(['legal_acceptance', 'legal_acceptance']);
    expect(upserts[1]?.rows).toEqual([
      {
        user_id: 'u1',
        kind: 'health_data_pledge',
        version: HEALTH_PLEDGE.version,
        accepted_at: now.toISOString(),
      },
    ]);
  });

  it('skips the pledge for people who do not own a business', async () => {
    const { client, upserts } = fakeClient({ legal_acceptance: {} });
    await reacceptLegal(client, 'u1', { pledge: false }, now);
    expect(upserts).toHaveLength(1);
  });

  it('fails loudly when the pledge cannot be stored', async () => {
    const { client } = fakeClient({ legal_acceptance: { error: { message: 'rls' } } });
    await expect(acceptHealthPledge(client, 'u1', now)).rejects.toThrow('rls');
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
