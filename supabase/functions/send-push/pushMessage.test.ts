import { buildMessage, formatStart, type PushRow } from './pushMessage';

function row(overrides: Partial<PushRow> = {}): PushRow {
  return {
    item_id: 'n1',
    kind: 'booking_confirmed',
    channel: 'web',
    endpoint: 'https://push.example/1',
    p256dh: 'k',
    auth: 'a',
    business_name: 'Estudio Barracas',
    session_title: 'Alfarería',
    // 21:00 UTC = 18:00 en Buenos Aires.
    session_starts_at: '2027-01-18T21:00:00Z',
    actor_name: null,
    data: null,
    ...overrides,
  };
}

describe('formatStart', () => {
  it('usa la hora de Buenos Aires, sin importar la zona del servidor', () => {
    expect(formatStart('2027-01-18T21:00:00Z')).toBe('lun 18 ene 18:00');
  });
});

describe('buildMessage', () => {
  it('pone el comercio de título y la frase de la campana de cuerpo', () => {
    const message = buildMessage(row());
    expect(message.title).toBe('Estudio Barracas');
    expect(message.body).toBe('Tu reserva se confirmó: Alfarería (lun 18 ene 18:00).');
    expect(message.path).toBe('/avisos');
  });

  it('lleva a Solicitudes y a Clientes los avisos del profe', () => {
    expect(buildMessage(row({ kind: 'new_request', actor_name: 'Ana' })).path).toBe(
      '/comercio/solicitudes',
    );
    expect(buildMessage(row({ kind: 'new_student', actor_name: 'Ana' })).path).toBe(
      '/comercio/clientes',
    );
  });

  it('nombra a la persona solo cuando la base la mandó', () => {
    expect(buildMessage(row({ kind: 'new_request', actor_name: 'Ana' })).body).toContain(
      'Ana pidió lugar',
    );
    expect(buildMessage(row({ kind: 'student_cancelled' })).body).toMatch(/^Alguien canceló/);
  });

  it('distingue deshacer de cancelar', () => {
    const undone = buildMessage(
      row({ kind: 'student_cancelled', actor_name: 'Ana', data: { undone: true } }),
    );
    expect(undone.body).toContain('deshizo');
  });

  it('cuenta los créditos en singular y plural, con la nota si hay', () => {
    expect(buildMessage(row({ kind: 'credits_granted', data: { quantity: 1 } })).body).toBe(
      'Estudio Barracas te cargó 1 crédito.',
    );
    expect(
      buildMessage(row({ kind: 'credits_granted', data: { quantity: 4, note: 'regalo' } })).body,
    ).toBe('Estudio Barracas te cargó 4 créditos: regalo');
  });

  it('un tipo de aviso que todavía no tiene frase manda un aviso genérico', () => {
    expect(buildMessage(row({ kind: 'algo_nuevo' })).body).toBe(
      'Tenés un aviso nuevo en Estudio Barracas.',
    );
  });

  it('el recordatorio dice la hora y vence cuando empieza la reserva', () => {
    const message = buildMessage(row({ kind: 'class_reminder', item_id: 'b9' }));
    expect(message.title).toBe('Tu reserva empieza en 30 minutos');
    expect(message.body).toBe('Alfarería · 18:00 · Estudio Barracas');
    expect(message.ttlSeconds).toBe(1800);
    expect(message.tag).toBe('reminder-b9');
  });
});
