import {
  getUserLocationState,
  requestUserLocation,
  resetUserLocation,
  type Locator,
} from './userLocation';

const POINT = { latitude: -34.6, longitude: -58.4 };

beforeEach(resetUserLocation);

describe('requestUserLocation', () => {
  it('starts without asking for anything', () => {
    expect(getUserLocationState()).toEqual({ location: null, status: 'idle' });
  });

  it('keeps the position when it is granted', async () => {
    await requestUserLocation(async () => POINT);
    expect(getUserLocationState()).toEqual({ location: POINT, status: 'idle' });
  });

  it('reports a refusal and keeps no position', async () => {
    await requestUserLocation(async () => 'denied');
    expect(getUserLocationState()).toEqual({ location: null, status: 'denied' });
  });

  it('reports "unavailable" when reading the position fails', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    await requestUserLocation(async () => {
      throw new Error('timeout');
    });
    expect(getUserLocationState()).toEqual({ location: null, status: 'unavailable' });
    consoleError.mockRestore();
  });

  it('can retry after a refusal', async () => {
    await requestUserLocation(async () => 'denied');
    await requestUserLocation(async () => POINT);
    expect(getUserLocationState().location).toEqual(POINT);
  });

  it('ignores a second tap while it is already asking', async () => {
    let finish: (value: typeof POINT) => void = () => undefined;
    const slow: Locator = () => new Promise((resolve) => (finish = resolve));
    const first = requestUserLocation(slow);
    const locate = jest.fn(async () => POINT);
    await requestUserLocation(locate);
    expect(locate).not.toHaveBeenCalled();
    finish(POINT);
    await first;
    expect(getUserLocationState().location).toEqual(POINT);
  });
});
