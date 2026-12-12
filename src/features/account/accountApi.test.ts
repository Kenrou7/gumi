import type { TypedSupabaseClient } from '@/lib/supabase/client';

import {
  confirmEmailChange,
  loadProfileContact,
  loadProfileName,
  requestEmailChange,
  requestPasswordCode,
  savePassword,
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
    const { client } = profileClient({ data: { phone: null, contact_email: null }, error: null });
    await expect(loadProfileContact(client, 'u1')).resolves.toEqual({
      phone: '',
      contactEmail: '',
    });
  });

  it('saves blanks as null and lowercases the mail', async () => {
    const { client, update } = profileClient({ error: null });
    await updateProfileContact(client, 'u1', { phone: ' ', contactEmail: ' Ana@B.com ' });
    expect(update).toHaveBeenCalledWith({ phone: null, contact_email: 'ana@b.com' });
  });

  it('throws what the database reports', async () => {
    const { client } = profileClient({ error: { message: 'check violation' } });
    await expect(
      updateProfileContact(client, 'u1', { phone: '', contactEmail: '' }),
    ).rejects.toThrow('check violation');
  });
});
