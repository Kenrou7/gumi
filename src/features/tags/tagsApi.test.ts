import type { TypedSupabaseClient } from '@/lib/supabase/client';

import { addBusinessTag, loadBusinessTags, loadTagCatalog, removeBusinessTag } from './tagsApi';

/** A fake query builder: every chained call returns itself, and awaiting it gives `result`. */
function fakeClient(result: { data?: unknown; error?: { message: string } | null }) {
  const calls: Record<string, unknown[]> = {};
  const builder: Record<string, unknown> = {
    then: (resolve: (value: unknown) => void) => resolve({ error: null, ...result }),
  };
  for (const method of ['select', 'eq', 'order', 'insert', 'delete']) {
    builder[method] = (...args: unknown[]) => {
      calls[method] = args;
      return builder;
    };
  }
  const from = jest.fn(() => builder);
  const rpc = jest.fn(() => builder);
  return { client: { from, rpc } as unknown as TypedSupabaseClient, from, rpc, calls };
}

describe('loadBusinessTags', () => {
  it('maps the rows of the shop', async () => {
    const { client, calls } = fakeClient({ data: [{ id: 'a', name: 'torno' }] });
    expect(await loadBusinessTags(client, 'biz')).toEqual([{ id: 'a', name: 'torno' }]);
    expect(calls.eq).toEqual(['business_id', 'biz']);
  });

  it('throws what the database said', async () => {
    const { client } = fakeClient({ error: { message: 'boom' } });
    await expect(loadBusinessTags(client, 'biz')).rejects.toThrow('boom');
  });
});

describe('addBusinessTag', () => {
  it('sends the tag already normalized', async () => {
    const { client, calls } = fakeClient({});
    await addBusinessTag(client, 'biz', '  Torno  ');
    expect(calls.insert).toEqual([{ business_id: 'biz', name: 'torno' }]);
  });

  it('throws when the database refuses (e.g. over the limit)', async () => {
    const { client } = fakeClient({ error: { message: 'hasta 10 etiquetas' } });
    await expect(addBusinessTag(client, 'biz', 'x')).rejects.toThrow('hasta 10');
  });
});

describe('removeBusinessTag', () => {
  it('deletes by id', async () => {
    const { client, calls } = fakeClient({});
    await removeBusinessTag(client, 'tag-1');
    expect(calls.eq).toEqual(['id', 'tag-1']);
  });
});

describe('loadTagCatalog', () => {
  it('maps the public catalog', async () => {
    const { client, rpc } = fakeClient({ data: [{ name: 'torno', businesses: 3 }] });
    expect(await loadTagCatalog(client)).toEqual([{ name: 'torno', businesses: 3 }]);
    expect(rpc).toHaveBeenCalledWith('list_business_tags');
  });
});
