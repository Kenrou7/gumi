import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';

import { AddressField } from './AddressField';
import { suggestAddresses } from './locationApi';
import { fetchMapPreview } from './previewApi';
import type { BusinessProfileInput } from './validation';

jest.mock('@/lib/supabase/client', () => ({ getSupabase: () => ({}) }));
jest.mock('./locationApi', () => ({ suggestAddresses: jest.fn() }));
jest.mock('./previewApi', () => ({ fetchMapPreview: jest.fn() }));

const POINT = { latitude: -34.60372, longitude: -58.38159 };
const OTHER = { latitude: -34.64, longitude: -58.38 };
const base: BusinessProfileInput = {
  name: 'Mi Estudio',
  address: '',
  location: null,
  contactPhone: '',
  description: '',
};

/** The field as a form keeps it: every change feeds back into the value. */
function Form({ initial, onChange }: { initial: BusinessProfileInput; onChange: jest.Mock }) {
  const [value, setValue] = useState(initial);
  return (
    <AddressField
      value={value}
      onChange={(next) => {
        onChange(next);
        setValue(next);
      }}
      errors={{}}
    />
  );
}

// The list is not an accessible element by itself (its options are), so it is found by its label.
const LIST = 'Sugerencias de dirección';
const field = () => screen.getByLabelText('Dirección');
const key = (name: string) =>
  fireEvent(field(), 'keyPress', { nativeEvent: { key: name }, preventDefault: jest.fn() });

async function typeAndWait(text: string) {
  await fireEvent.changeText(field(), text);
  await act(async () => {
    await jest.advanceTimersByTimeAsync(500);
  });
}

describe('AddressField', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.mocked(suggestAddresses).mockReset();
    jest
      .mocked(fetchMapPreview)
      .mockReset()
      .mockReturnValue(new Promise(() => {}));
  });
  afterEach(() => jest.useRealTimers());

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

    await fireEvent.changeText(field(), 'Corrientes 12345');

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

    await fireEvent.changeText(field(), 'Corrientes 1234 ');

    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ location: POINT }));
  });

  it('says it is searching until the suggestions arrive, then lets one be picked', async () => {
    jest.mocked(suggestAddresses).mockResolvedValue([{ label: 'Corrientes 1234, CABA', ...POINT }]);
    const onChange = jest.fn();
    await render(<Form initial={base} onChange={onChange} />);

    await fireEvent.changeText(field(), 'Corrientes 1234');
    expect(screen.getByText('Buscando direcciones…')).toBeOnTheScreen();

    await act(async () => {
      await jest.advanceTimersByTimeAsync(500);
    });
    expect(screen.queryByText('Buscando direcciones…')).not.toBeOnTheScreen();
    await fireEvent.press(
      screen.getByRole('option', { name: 'Usar la dirección Corrientes 1234, CABA' }),
    );

    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ address: 'Corrientes 1234, CABA', location: POINT }),
    );
    expect(screen.queryByLabelText(LIST)).not.toBeOnTheScreen();
    expect(screen.getByText('Ubicación confirmada.')).toBeOnTheScreen();
  });

  it('shows the map of the confirmed point, loading it first, and drops it when the point is lost', async () => {
    let arrive: (uri: string) => void = () => {};
    jest.mocked(fetchMapPreview).mockReturnValue(new Promise((resolve) => (arrive = resolve)));
    await render(
      <Form
        initial={{ ...base, address: 'Corrientes 1234', location: POINT }}
        onChange={jest.fn()}
      />,
    );

    expect(screen.getByText('Cargando el mapa…')).toBeOnTheScreen();
    await act(async () => arrive('data:image/png;base64,AAAA'));
    expect(await screen.findByLabelText('Mapa de la dirección elegida')).toBeOnTheScreen();
    expect(fetchMapPreview).toHaveBeenCalledWith(expect.anything(), POINT, expect.any(String));

    await fireEvent.changeText(field(), 'Corrientes 12345');
    expect(screen.queryByLabelText('Mapa de la dirección elegida')).not.toBeOnTheScreen();
    expect(
      screen.getByText(/^Sin ubicación: elegí una sugerencia para ver el mapa/),
    ).toBeOnTheScreen();
  });

  it('says so when the map cannot be loaded, and logs why', async () => {
    const log = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    jest.mocked(fetchMapPreview).mockRejectedValue(new Error('map_unavailable'));
    await render(
      <Form
        initial={{ ...base, address: 'Corrientes 1234', location: POINT }}
        onChange={jest.fn()}
      />,
    );

    expect(await screen.findByText(/^No pudimos mostrar el mapa/)).toBeOnTheScreen();
    expect(log).toHaveBeenCalledWith(
      'No se pudo cargar el mapa de la dirección',
      expect.any(Error),
    );
  });

  it('tells when nothing matched', async () => {
    jest.mocked(suggestAddresses).mockResolvedValue([]);
    await render(<Form initial={base} onChange={jest.fn()} />);

    await typeAndWait('Calle Inventada 99');

    expect(screen.getByText(/^No encontramos esa dirección/)).toBeOnTheScreen();
  });

  it('tells when the lookup failed', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    jest.mocked(suggestAddresses).mockRejectedValue(new Error('500'));
    await render(<Form initial={base} onChange={jest.fn()} />);

    await typeAndWait('Montes de Oca 900');

    expect(screen.getByText(/^No pudimos buscar sugerencias/)).toBeOnTheScreen();
    expect(console.error).toHaveBeenCalled();
  });

  it('picks with the arrows and Enter, and closes with Escape', async () => {
    jest.mocked(suggestAddresses).mockResolvedValue([
      { label: 'Montes de Oca 900, Barracas', ...POINT },
      { label: 'Montes de Oca 990, Barracas', ...OTHER },
    ]);
    const onChange = jest.fn();
    await render(<Form initial={base} onChange={onChange} />);
    await typeAndWait('Montes de Oca 9');

    await key('Escape');
    expect(screen.queryByLabelText(LIST)).not.toBeOnTheScreen();

    await key('ArrowDown');
    await key('ArrowDown');
    expect(
      screen.getByRole('option', { name: 'Usar la dirección Montes de Oca 990, Barracas' }),
    ).toBeSelected();
    await key('Enter');

    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ address: 'Montes de Oca 990, Barracas', location: OTHER }),
    );
  });

  it('closes the suggestions when the field loses focus', async () => {
    jest.mocked(suggestAddresses).mockResolvedValue([{ label: 'Corrientes 1234, CABA', ...POINT }]);
    await render(<Form initial={base} onChange={jest.fn()} />);
    await typeAndWait('Corrientes 1234');
    expect(screen.getByLabelText(LIST)).toBeOnTheScreen();

    await fireEvent(field(), 'blur');

    expect(screen.queryByLabelText(LIST)).not.toBeOnTheScreen();
  });

  it('shows nothing about the location when there is no address', async () => {
    await render(<AddressField value={base} onChange={jest.fn()} errors={{}} />);

    expect(screen.queryByText(/ubicación/i)).not.toBeOnTheScreen();
    expect(suggestAddresses).not.toHaveBeenCalled();
  });
});
