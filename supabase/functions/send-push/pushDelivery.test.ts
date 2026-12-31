import { deliver, isExpired, type Sender } from './pushDelivery';
import type { PushRow } from './pushMessage';

function row(endpoint: string): PushRow {
  return {
    item_id: 'n1',
    kind: 'booking_confirmed',
    channel: 'web',
    endpoint,
    p256dh: 'k',
    auth: 'a',
    business_name: 'Estudio',
    session_title: null,
    session_starts_at: null,
    actor_name: null,
    data: null,
  };
}

describe('isExpired', () => {
  it('solo 404 y 410 son un dispositivo que ya no existe', () => {
    expect([404, 410].every(isExpired)).toBe(true);
    expect([undefined, 400, 401, 429, 500, 503].some(isExpired)).toBe(false);
  });
});

describe('deliver', () => {
  beforeEach(() => jest.spyOn(console, 'error').mockImplementation(() => undefined));
  afterEach(() => jest.restoreAllMocks());

  it('cuenta lo enviado y junta los dispositivos vencidos para borrarlos', async () => {
    const send: Sender = async (r) => {
      if (r.endpoint === 'viejo') return { ok: false, statusCode: 410 };
      return { ok: true };
    };
    const report = await deliver([row('a'), row('viejo'), row('b')], send);
    expect(report).toEqual({ sent: 2, failed: 0, expired: ['viejo'] });
  });

  it('un fallo de red o del servicio no borra el dispositivo', async () => {
    const send: Sender = async (r) => {
      if (r.endpoint === 'cae') throw new Error('network');
      return { ok: false, statusCode: 503 };
    };
    const report = await deliver([row('cae'), row('lento')], send);
    expect(report).toEqual({ sent: 0, failed: 2, expired: [] });
  });

  it('con un lote vacío no hace nada', async () => {
    const send = jest.fn();
    expect(await deliver([], send)).toEqual({ sent: 0, failed: 0, expired: [] });
    expect(send).not.toHaveBeenCalled();
  });
});
