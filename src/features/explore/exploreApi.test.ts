import type { TypedSupabaseClient } from '@/lib/supabase/client';

import { EXPLORE_PAGE_SIZE, listPublicBusinesses } from './exploreApi';

function clientWith(result: { data?: unknown; error?: { message: string } | null }) {
  // The seal lookup is a second call: only the list call gets the given result.
  const rpc = jest.fn((name: string) =>
    Promise.resolve(
      name === 'get_featured_slugs'
        ? { data: ['sur'], error: null }
        : { data: null, error: null, ...result },
    ),
  );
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
          latitude: null,
          longitude: null,
        },
        {
          slug: 'sur',
          name: 'Sur',
          description: '',
          address: 'Salta 1',
          upcoming_classes: 0,
          logo_path: null,
          latitude: -34.6,
          longitude: -58.4,
        },
      ],
    });
    await expect(listPublicBusinesses(client, '  palermo ', 40, 'torno')).resolves.toEqual([
      {
        slug: 'box',
        name: 'Box',
        description: '',
        address: '',
        upcomingClasses: 3,
        logoPath: 'b/1.jpg',
        location: null,
        featured: false,
      },
      {
        slug: 'sur',
        name: 'Sur',
        description: '',
        address: 'Salta 1',
        upcomingClasses: 0,
        logoPath: null,
        location: { latitude: -34.6, longitude: -58.4 },
        featured: true,
      },
    ]);
    expect(rpc).toHaveBeenCalledWith('list_public_businesses', {
      p_query: 'palermo',
      p_limit: EXPLORE_PAGE_SIZE,
      p_offset: 40,
      p_tag: 'torno',
    });
  });

  it('throws when the call fails', async () => {
    const { client } = clientWith({ error: { message: 'boom' } });
    await expect(listPublicBusinesses(client, '', 0)).rejects.toThrow('boom');
  });
});
