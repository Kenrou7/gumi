import type { TypedSupabaseClient } from '@/lib/supabase/client';

import { loadSessionHistory } from './teacherApi';

describe('loadSessionHistory', () => {
  it('maps the history rows', async () => {
    const rpc = jest.fn().mockResolvedValue({
      error: null,
      data: [
        {
          session_id: 's1',
          title: 'Yoga',
          starts_at: '2026-12-08T21:00:00Z',
          cancelled: false,
          attended: 3,
          no_show: 1,
          booked: 4,
        },
      ],
    });
    const client = { rpc } as unknown as TypedSupabaseClient;
    expect(await loadSessionHistory(client, 'biz')).toEqual([
      {
        sessionId: 's1',
        title: 'Yoga',
        startsAt: '2026-12-08T21:00:00Z',
        cancelled: false,
        attended: 3,
        noShow: 1,
        booked: 4,
      },
    ]);
    expect(rpc).toHaveBeenCalledWith('get_session_history', { p_business_id: 'biz' });
  });
});
