import type { TypedSupabaseClient } from '@/lib/supabase/client';

import { loadProfileName, updateProfileName } from './accountApi';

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
