import { suggestAddresses } from './locationApi';

function clientReturning(result: { data?: unknown; error?: { message: string } | null }) {
  const invoke = jest.fn().mockResolvedValue({ data: null, error: null, ...result });
  return { client: { functions: { invoke } } as never, invoke };
}

describe('suggestAddresses', () => {
  it('sends the address to the Edge Function and returns labelled suggestions', async () => {
    const { client, invoke } = clientReturning({
      data: {
        suggestions: [
          {
            latitude: -34.6,
            longitude: -58.4,
            street: 'Avenida Corrientes',
            housenumber: '1234',
            city: 'Buenos Aires',
            state: 'CABA',
          },
        ],
      },
    });
    await expect(suggestAddresses(client, 'Corrientes 12')).resolves.toEqual([
      { latitude: -34.6, longitude: -58.4, label: 'Avenida Corrientes 1234, Buenos Aires, CABA' },
    ]);
    expect(invoke).toHaveBeenCalledWith('geocode-address', { body: { address: 'Corrientes 12' } });
  });

  it('returns an empty list when nothing matches', async () => {
    const { client } = clientReturning({ data: { suggestions: [] } });
    await expect(suggestAddresses(client, 'zzz')).resolves.toEqual([]);
  });

  it('throws when the lookup fails', async () => {
    const { client } = clientReturning({ error: { message: 'boom' } });
    await expect(suggestAddresses(client, 'x')).rejects.toThrow('boom');
  });
});
