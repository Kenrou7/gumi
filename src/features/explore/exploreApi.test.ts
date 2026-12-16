import type { TypedSupabaseClient } from '@/lib/supabase/client';

import { EXPLORE_PAGE_SIZE, listPublicBusinesses } from './exploreApi';

function clientWith(result: { data?: unknown; error?: { message: string } | null }) {
  const rpc = jest.fn().mockResolvedValue({ data: null, error: null, ...result });
  return { client: { rpc } as unknown as TypedSupabaseClient, rpc };
}

describe('listPublicBusinesses', () => {
  it('asks for a page with the trimmed query and maps nulls to empty strings', async () => {
    const { client, rpc } = clientWith({
      data: [
        {
          slug: 'box',
          name: 'Box',
          description: null,
          address: null,
          upcoming_classes: 3,
          logo_path: 'b/1.jpg',
        },
      ],
    });
    await expect(listPublicBusinesses(client, '  palermo ', 40)).resolves.toEqual([
      {
        slug: 'box',
        name: 'Box',
        description: '',
        address: '',
        upcomingClasses: 3,
        logoPath: 'b/1.jpg',
      },
    ]);
    expect(rpc).toHaveBeenCalledWith('list_public_businesses', {
      p_query: 'palermo',
      p_limit: EXPLORE_PAGE_SIZE,
      p_offset: 40,
    });
  });

  it('throws when the call fails', async () => {
    const { client } = clientWith({ error: { message: 'boom' } });
    await expect(listPublicBusinesses(client, '', 0)).rejects.toThrow('boom');
  });
});
