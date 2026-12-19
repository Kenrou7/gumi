import { fireEvent, render, screen } from '@testing-library/react-native';

import { AddressField } from './BusinessFields';
import { suggestAddresses } from './locationApi';
import type { BusinessProfileInput } from './validation';

jest.mock('@/lib/supabase/client', () => ({ getSupabase: () => ({}) }));
jest.mock('./locationApi', () => ({ suggestAddresses: jest.fn() }));

const POINT = { latitude: -34.60372, longitude: -58.38159 };
const base: BusinessProfileInput = {
  name: 'Mi Estudio',
  address: '',
  location: null,
  contactPhone: '',
  description: '',
};

describe('AddressField', () => {
  beforeEach(() => jest.mocked(suggestAddresses).mockReset());

  it('drops the confirmed point when the address is edited by hand', async () => {
    const onChange = jest.fn();
    await render(
      <AddressField
        value={{ ...base, address: 'Corrientes 1234', location: POINT }}
        onChange={onChange}
        errors={{}}
      />,
    );
    expect(screen.getByText('Ubicación confirmada.')).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText('Dirección'), 'Corrientes 12345');

    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ address: 'Corrientes 12345', location: null }),
    );
  });

  it('keeps the point when the text does not really change', async () => {
    const onChange = jest.fn();
    await render(
      <AddressField
        value={{ ...base, address: 'Corrientes 1234', location: POINT }}
        onChange={onChange}
        errors={{}}
      />,
    );

    await fireEvent.changeText(screen.getByLabelText('Dirección'), 'Corrientes 1234 ');

    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ location: POINT }));
  });

  it('fills in address and point when a suggestion is picked', async () => {
    jest.mocked(suggestAddresses).mockResolvedValue([{ label: 'Corrientes 1234, CABA', ...POINT }]);
    const onChange = jest.fn();
    await render(
      <AddressField
        value={{ ...base, address: 'Corrientes 1234' }}
        onChange={onChange}
        errors={{}}
      />,
    );

    const suggestion = await screen.findByRole('button', {
      name: 'Usar la dirección Corrientes 1234, CABA',
    });
    await fireEvent.press(suggestion);

    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ address: 'Corrientes 1234, CABA', location: POINT }),
    );
  });

  it('shows nothing about the location when there is no address', async () => {
    await render(<AddressField value={base} onChange={jest.fn()} errors={{}} />);

    expect(screen.queryByText(/ubicación/i)).not.toBeOnTheScreen();
    expect(suggestAddresses).not.toHaveBeenCalled();
  });
});
