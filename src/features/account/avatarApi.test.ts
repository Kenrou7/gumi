import type { TypedSupabaseClient } from '@/lib/supabase/client';

import { copyGoogleAvatar } from './avatarApi';

function clientReplying(reply: { data: unknown; error: { message: string } | null }) {
  const invoke = jest.fn().mockResolvedValue(reply);
  return { invoke, client: { functions: { invoke } } as unknown as TypedSupabaseClient };
}

describe('copyGoogleAvatar', () => {
  it('sends only the replace flag, never a URL', async () => {
    const { invoke, client } = clientReplying({
      data: { copied: true, path: 'u/1.jpg' },
      error: null,
    });
    await expect(copyGoogleAvatar(client, true)).resolves.toEqual({
      copied: true,
      path: 'u/1.jpg',
    });
    expect(invoke).toHaveBeenCalledWith('copy-google-avatar', { body: { replace: true } });
  });

  it('reports not copied when the server kept the own photo', async () => {
    const { client } = clientReplying({
      data: { copied: false, reason: 'has_own_photo' },
      error: null,
    });
    await expect(copyGoogleAvatar(client, false)).resolves.toEqual({ copied: false });
  });

  it('throws when the function fails', async () => {
    const { client } = clientReplying({ data: null, error: { message: 'boom' } });
    await expect(copyGoogleAvatar(client, false)).rejects.toThrow('boom');
  });

  it('surfaces the reason the function put in its response body', async () => {
    const context = new Response(
      JSON.stringify({ error: 'download_failed', detail: 'status_404' }),
      {
        status: 502,
      },
    );
    const { client } = clientReplying({
      data: null,
      error: { message: 'Edge Function returned a non-2xx status code', context } as never,
    });
    await expect(copyGoogleAvatar(client, true)).rejects.toThrow('download_failed: status_404');
  });
});
