import { geocodeAddress } from './locationApi';

function clientReturning(result: { data?: unknown; error?: { message: string } | null }) {
  const invoke = jest.fn().mockResolvedValue({ data: null, error: null, ...result });
  return { client: { functions: { invoke } } as never, invoke };
}

describe('geocodeAddress', () => {
  it('sends the address to the Edge Function and returns the candidate', async () => {
    const { client, invoke } = clientReturning({
      data: { found: true, latitude: -34.6, longitude: -58.4, label: 'Av. Corrientes 1234' },
    });
    await expect(geocodeAddress(client, 'Corrientes 1234')).resolves.toEqual({
      latitude: -34.6,
      longitude: -58.4,
      label: 'Av. Corrientes 1234',
    });
    expect(invoke).toHaveBeenCalledWith('geocode-address', {
      body: { address: 'Corrientes 1234' },
    });
  });

  it('returns null when nothing matches', async () => {
    const { client } = clientReturning({ data: { found: false } });
    await expect(geocodeAddress(client, 'zzz')).resolves.toBeNull();
  });

  it('throws when the lookup fails', async () => {
    const { client } = clientReturning({ error: { message: 'boom' } });
    await expect(geocodeAddress(client, 'x')).rejects.toThrow('boom');
  });
});
