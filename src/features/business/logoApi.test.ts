import type { TypedSupabaseClient } from '@/lib/supabase/client';

import { removeLogo, uploadLogo } from './logoApi';

function fakeClient(options: { uploadError?: string } = {}) {
  const updates: { values: unknown; id: unknown }[] = [];
  const upload = jest
    .fn()
    .mockResolvedValue({ error: options.uploadError ? { message: options.uploadError } : null });
  const remove = jest.fn().mockResolvedValue({ error: null });
  const client = {
    storage: { from: jest.fn(() => ({ upload, remove })) },
    from: () => ({
      update: (values: unknown) => ({
        eq: (_column: string, id: unknown) => {
          updates.push({ values, id });
          return Promise.resolve({ error: null });
        },
      }),
    }),
  } as unknown as TypedSupabaseClient;
  return { client, upload, remove, updates };
}

describe('uploadLogo', () => {
  it('uploads into the shop folder, points the shop at it and drops the old file', async () => {
    const { client, upload, remove, updates } = fakeClient();
    const path = await uploadLogo(client, 'b-1', new ArrayBuffer(4), 'b-1/old.jpg');
    expect(path).toMatch(/^b-1\/\d+\.jpg$/);
    expect(upload).toHaveBeenCalledWith(path, expect.any(ArrayBuffer), {
      contentType: 'image/jpeg',
    });
    expect(updates).toEqual([{ values: { logo_path: path }, id: 'b-1' }]);
    expect(remove).toHaveBeenCalledWith(['b-1/old.jpg']);
  });

  it('leaves the shop untouched when the upload fails', async () => {
    const { client, updates } = fakeClient({ uploadError: 'denied' });
    await expect(uploadLogo(client, 'b-1', new ArrayBuffer(4), null)).rejects.toThrow('denied');
    expect(updates).toEqual([]);
  });
});

describe('removeLogo', () => {
  it('clears the path and deletes the stored file', async () => {
    const { client, remove, updates } = fakeClient();
    await removeLogo(client, 'b-1', 'b-1/1.jpg');
    expect(updates).toEqual([{ values: { logo_path: null }, id: 'b-1' }]);
    expect(remove).toHaveBeenCalledWith(['b-1/1.jpg']);
  });
});
