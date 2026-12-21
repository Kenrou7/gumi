import { FunctionsHttpError } from '@supabase/supabase-js';

import type { TypedSupabaseClient } from '@/lib/supabase/client';

import {
  confirmEmailChange,
  deleteAccount,
  linkGoogle,
  signOutEverywhere,
  unlinkGoogle,
  loadProfileBadge,
  loadProfileContact,
  loadProfileName,
  requestEmailChange,
  requestPasswordCode,
  savePassword,
  sendFeedback,
  updateProfileContact,
  updateProfileName,
} from './accountApi';

describe('email change api', () => {
  function authClient(error: { message: string } | null = null) {
    const auth = {
      updateUser: jest.fn().mockResolvedValue({ error }),
      verifyOtp: jest.fn().mockResolvedValue({ error }),
    };
    return { auth, client: { auth } as unknown as TypedSupabaseClient };
  }

  it('asks Supabase to change to the normalized mail', async () => {
    const { auth, client } = authClient();
    await requestEmailChange(client, ' Nuevo@B.com ');
    expect(auth.updateUser).toHaveBeenCalledWith({ email: 'nuevo@b.com' });
  });

  it('confirms with the email_change code', async () => {
    const { auth, client } = authClient();
    await confirmEmailChange(client, 'Nuevo@B.com', '123456');
    expect(auth.verifyOtp).toHaveBeenCalledWith({
      email: 'nuevo@b.com',
      token: '123456',
      type: 'email_change',
    });
  });

  it('throws what Supabase reports', async () => {
    const { client } = authClient({ message: 'already registered' });
    await expect(requestEmailChange(client, 'a@b.com')).rejects.toThrow('already registered');
    await expect(confirmEmailChange(client, 'a@b.com', '123456')).rejects.toThrow('already');
  });
});

describe('password api', () => {
  it('reauthenticates, then sets the password with the code as nonce', async () => {
    const auth = {
      reauthenticate: jest.fn().mockResolvedValue({ error: null }),
      updateUser: jest.fn().mockResolvedValue({ error: null }),
    };
    const client = { auth } as unknown as TypedSupabaseClient;
    await requestPasswordCode(client);
    await savePassword(client, 'clave-larga-123', '123456');
    expect(auth.reauthenticate).toHaveBeenCalled();
    expect(auth.updateUser).toHaveBeenCalledWith({
      password: 'clave-larga-123',
      nonce: '123456',
      data: { has_password: true },
    });
  });

  it('throws what Supabase reports', async () => {
    const auth = { updateUser: jest.fn().mockResolvedValue({ error: { message: 'weak' } }) };
    const client = { auth } as unknown as TypedSupabaseClient;
    await expect(savePassword(client, 'x', '123456')).rejects.toThrow('weak');
  });
});

function fakeClient(result: { data?: unknown; error?: { message: string } | null }) {
  const update = jest.fn();
  const eq = jest.fn();
  const chain = {
    select: () => chain,
    update: (values: unknown) => {
      update(values);
      return chain;
    },
    eq: (column: string, value: string) => {
      eq(column, value);
      return chain;
    },
    single: () => Promise.resolve({ error: null, ...result }),
    then: (resolve: (value: unknown) => unknown) => resolve({ error: null, ...result }),
  };
  return { client: { from: () => chain } as unknown as TypedSupabaseClient, update, eq };
}

describe('account api', () => {
  it('reads the name of the profile', async () => {
    const { client } = fakeClient({ data: { full_name: 'Ana' } });
    await expect(loadProfileName(client, 'u1')).resolves.toBe('Ana');
  });

  it('reads the name and photo for the navigation bar', async () => {
    const { client, eq } = fakeClient({ data: { full_name: 'Ana', avatar_path: 'u1/a.jpg' } });
    await expect(loadProfileBadge(client, 'u1')).resolves.toEqual({
      fullName: 'Ana',
      avatarPath: 'u1/a.jpg',
    });
    expect(eq).toHaveBeenCalledWith('user_id', 'u1');
  });

  it('saves the trimmed name for that user only', async () => {
    const { client, update, eq } = fakeClient({});
    await updateProfileName(client, 'u1', '  Ana Pérez ');
    expect(update).toHaveBeenCalledWith({ full_name: 'Ana Pérez' });
    expect(eq).toHaveBeenCalledWith('user_id', 'u1');
  });

  it('fails loudly when the database rejects the change', async () => {
    const { client } = fakeClient({ error: { message: 'denied' } });
    await expect(updateProfileName(client, 'u1', 'Ana')).rejects.toThrow('denied');
  });
});

describe('profile contact api', () => {
  function profileClient(result: { data?: unknown; error: { message: string } | null }) {
    const eq = jest
      .fn()
      .mockReturnValue({ single: jest.fn().mockResolvedValue(result), ...result });
    const update = jest.fn().mockReturnValue({ eq: jest.fn().mockResolvedValue(result) });
    const select = jest.fn().mockReturnValue({ eq });
    const from = jest.fn().mockReturnValue({ select, update });
    return { from, update, client: { from } as unknown as TypedSupabaseClient };
  }

  it('loads empty strings for missing contact data', async () => {
    const { client } = profileClient({ data: { phone: null, staff_phone: null }, error: null });
    await expect(loadProfileContact(client, 'u1')).resolves.toEqual({
      phone: '',
      staffPhone: '',
    });
  });

  it('saves blanks as null', async () => {
    const { client, update } = profileClient({ error: null });
    await updateProfileContact(client, 'u1', { phone: ' ', staffPhone: '+54 9 11 5555-1234' });
    expect(update).toHaveBeenCalledWith({ phone: null, staff_phone: '+54 9 11 5555-1234' });
  });

  it('throws what the database reports', async () => {
    const { client } = profileClient({ error: { message: 'check violation' } });
    await expect(updateProfileContact(client, 'u1', { phone: '', staffPhone: '' })).rejects.toThrow(
      'check violation',
    );
  });
});

describe('sessions and google identity api', () => {
  function authClient(over: Record<string, unknown> = {}) {
    const auth = {
      signOut: jest.fn().mockResolvedValue({ error: null }),
      linkIdentity: jest.fn().mockResolvedValue({ error: null }),
      unlinkIdentity: jest.fn().mockResolvedValue({ error: null }),
      getUserIdentities: jest.fn().mockResolvedValue({
        data: { identities: [{ provider: 'email' }, { provider: 'google', id: 'g1' }] },
        error: null,
      }),
      ...over,
    };
    return { auth, client: { auth } as unknown as TypedSupabaseClient };
  }

  it('signs out of every device with the global scope', async () => {
    const { auth, client } = authClient();
    await signOutEverywhere(client);
    expect(auth.signOut).toHaveBeenCalledWith({ scope: 'global' });
  });

  it('throws when the global sign out fails', async () => {
    const { client } = authClient({
      signOut: jest.fn().mockResolvedValue({ error: { message: 'x' } }),
    });
    await expect(signOutEverywhere(client)).rejects.toThrow('x');
  });

  it('links google coming back to the given page', async () => {
    const { auth, client } = authClient();
    await linkGoogle(client, 'https://app/perfil');
    expect(auth.linkIdentity).toHaveBeenCalledWith({
      provider: 'google',
      options: { redirectTo: 'https://app/perfil' },
    });
  });

  it('unlinks only the google identity', async () => {
    const { auth, client } = authClient();
    await unlinkGoogle(client);
    expect(auth.unlinkIdentity).toHaveBeenCalledWith({ provider: 'google', id: 'g1' });
  });

  it('does nothing when google is not linked', async () => {
    const { auth, client } = authClient({
      getUserIdentities: jest
        .fn()
        .mockResolvedValue({ data: { identities: [{ provider: 'email' }] }, error: null }),
    });
    await unlinkGoogle(client);
    expect(auth.unlinkIdentity).not.toHaveBeenCalled();
  });
});

describe('sendFeedback', () => {
  const feedback = {
    kind: 'problem' as const,
    message: '  No carga la agenda  ',
    contactOk: true,
    context: {
      screen: '/perfil',
      role: 'alumno',
      app: 'abc1234',
      device: 'x',
      width: 390,
    },
  };

  function insertClient(error: { message: string } | null) {
    const insert = jest.fn().mockResolvedValue({ error });
    const from = jest.fn().mockReturnValue({ insert });
    return { from, insert, client: { from } as unknown as TypedSupabaseClient };
  }

  it('inserts the report for the person with the trimmed text and the context', async () => {
    const { from, insert, client } = insertClient(null);
    await sendFeedback(client, 'u1', feedback);
    expect(from).toHaveBeenCalledWith('feedback');
    expect(insert).toHaveBeenCalledWith({
      user_id: 'u1',
      kind: 'problem',
      message: 'No carga la agenda',
      contact_ok: true,
      context: feedback.context,
    });
  });

  it('throws the database error (e.g. the daily limit)', async () => {
    const { client } = insertClient({ message: 'feedback_daily_limit' });
    await expect(sendFeedback(client, 'u1', feedback)).rejects.toThrow('feedback_daily_limit');
  });
});

describe('deleteAccount', () => {
  function functionsClient(result: { data: unknown; error: unknown }) {
    const invoke = jest.fn().mockResolvedValue(result);
    return { invoke, client: { functions: { invoke } } as unknown as TypedSupabaseClient };
  }

  it('sends the confirmation and where it was asked from, and returns the ticket', async () => {
    const { invoke, client } = functionsClient({
      data: { ok: true, ticket: 'B-000042', emailSent: true },
      error: null,
    });
    await expect(deleteAccount(client, 'ELIMINAR', 'baja')).resolves.toEqual({
      ticket: 'B-000042',
      emailSent: true,
    });
    expect(invoke).toHaveBeenCalledWith('delete-account', {
      body: { confirmation: 'ELIMINAR', source: 'baja' },
    });
  });

  it('counts as Perfil by default and tolerates an answer without a ticket', async () => {
    const { invoke, client } = functionsClient({ data: { ok: true }, error: null });
    await expect(deleteAccount(client, 'ELIMINAR')).resolves.toEqual({
      ticket: null,
      emailSent: false,
    });
    expect(invoke).toHaveBeenCalledWith('delete-account', {
      body: { confirmation: 'ELIMINAR', source: 'perfil' },
    });
  });

  it('throws the error code the function answered', async () => {
    const context = new Response(JSON.stringify({ error: 'teacher_has_business' }), {
      status: 409,
    });
    const { client } = functionsClient({ data: null, error: new FunctionsHttpError(context) });
    await expect(deleteAccount(client, 'ELIMINAR')).rejects.toThrow('teacher_has_business');
  });
});
