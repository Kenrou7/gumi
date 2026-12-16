import { pausedMessage } from './pauseLogic';

describe('pausedMessage', () => {
  it('counts the cancelled bookings', () => {
    expect(pausedMessage(0)).toBe('Pausamos tu comercio.');
    expect(pausedMessage(1)).toBe('Pausamos tu comercio y cancelamos 1 reserva.');
    expect(pausedMessage(4)).toBe('Pausamos tu comercio y cancelamos 4 reservas.');
  });
});
