import { fireEvent, render, screen } from '@testing-library/react-native';

import { Button } from './Button';
import { DangerZone } from './DangerZone';
import { EmptyState } from './EmptyState';
import { QuantityStepper, snapToStep } from './QuantityStepper';
import { ScreenHeader } from './ScreenHeader';
import { StatusChip } from './StatusChip';
import { TextField } from './TextField';

describe('Button', () => {
  it('runs its action when pressed', async () => {
    const onPress = jest.fn();
    await render(<Button label="Reservar" onPress={onPress} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Reservar' }));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['disabled', { disabled: true }],
    ['loading', { loading: true }],
  ])('ignores presses while %s', async (_state, props) => {
    const onPress = jest.fn();
    await render(<Button label="Reservar" onPress={onPress} {...props} />);

    const button = screen.getByRole('button', { name: 'Reservar' });
    await fireEvent.press(button);

    expect(onPress).not.toHaveBeenCalled();
    expect(button).toBeDisabled();
  });

  it('tells assistive tech when it is busy', async () => {
    await render(<Button label="Reservando" loading onPress={() => {}} />);

    expect(screen.getByRole('button', { name: 'Reservando' })).toBeBusy();
  });
});

describe('TextField', () => {
  it('is labelled and shows its hint', async () => {
    await render(<TextField label="Email" hint="Te mandamos un link." />);

    expect(screen.getByLabelText('Email')).toBeTruthy();
    expect(screen.getByText('Te mandamos un link.')).toBeTruthy();
  });

  it('shows the error instead of the hint', async () => {
    await render(<TextField label="Email" hint="Te mandamos un link." error="Falta la @." />);

    expect(screen.getByText('Falta la @.')).toBeTruthy();
    expect(screen.queryByText('Te mandamos un link.')).toBeNull();
  });

  it('forwards typed text', async () => {
    const onChangeText = jest.fn();
    await render(<TextField label="Nombre" onChangeText={onChangeText} />);

    await fireEvent.changeText(screen.getByLabelText('Nombre'), 'Lu');

    expect(onChangeText).toHaveBeenCalledWith('Lu');
  });

  it('shows a clear button only when there is text, and it empties the field', async () => {
    const onChangeText = jest.fn();
    const { rerender } = await render(
      <TextField
        label="Dirección"
        clearLabel="Borrar dirección"
        value=""
        onChangeText={onChangeText}
      />,
    );
    expect(screen.queryByRole('button', { name: 'Borrar dirección' })).toBeNull();

    await rerender(
      <TextField
        label="Dirección"
        clearLabel="Borrar dirección"
        value="Av. Montes de Oca 1"
        onChangeText={onChangeText}
      />,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Borrar dirección' }));

    expect(onChangeText).toHaveBeenCalledWith('');
  });

  it('has no clear button unless asked for', async () => {
    await render(<TextField label="Nombre" value="Lu" onChangeText={jest.fn()} />);

    expect(screen.queryByRole('button')).toBeNull();
  });
});

describe('StatusChip', () => {
  it('names the booking state in Spanish', async () => {
    await render(<StatusChip status="waitlist" />);

    expect(screen.getByText('En lista de espera')).toBeTruthy();
    expect(screen.getByLabelText('Estado: En lista de espera')).toBeTruthy();
  });
});

describe('ScreenHeader', () => {
  it('renders the title as a header', async () => {
    await render(<ScreenHeader title="Agenda" subtitle="Tus clases de la semana." />);

    expect(screen.getByRole('header', { name: 'Agenda' })).toBeTruthy();
    expect(screen.getByText('Tus clases de la semana.')).toBeTruthy();
  });
});

describe('DangerZone', () => {
  it('says it in words, not only with the red border, and keeps its actions usable', async () => {
    const onPress = jest.fn();
    await render(
      <DangerZone description="Son acciones serias.">
        <Button label="Eliminar mi cuenta" onPress={onPress} />
      </DangerZone>,
    );

    expect(screen.getByRole('header', { name: 'Zona de peligro' })).toBeTruthy();
    expect(screen.getByText('Son acciones serias.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Eliminar mi cuenta' }));
    expect(onPress).toHaveBeenCalled();
  });
});

describe('EmptyState', () => {
  it('offers the next step when there is one', async () => {
    const onPress = jest.fn();
    await render(
      <EmptyState
        title="No tenés turnos"
        body="Elegí una clase."
        action={{ label: 'Ver clases', onPress }}
      />,
    );

    await fireEvent.press(screen.getByRole('button', { name: 'Ver clases' }));

    expect(onPress).toHaveBeenCalled();
  });

  it('has no button when there is nothing to do', async () => {
    await render(<EmptyState title="Todo al día" body="No hay nada pendiente." />);

    expect(screen.queryByRole('button')).toBeNull();
  });
});

describe('QuantityStepper', () => {
  it('steps up and disables minus at the minimum', async () => {
    const onChange = jest.fn();
    await render(
      <QuantityStepper label="Cantidad de créditos" value={1} max={2} onChange={onChange} />,
    );

    expect(screen.getByRole('button', { name: 'Menos. Cantidad de créditos' })).toBeDisabled();
    await fireEvent.press(screen.getByRole('button', { name: 'Más. Cantidad de créditos' }));
    expect(onChange).toHaveBeenCalledWith(2);
  });

  it('disables plus at the maximum', async () => {
    await render(<QuantityStepper label="Cantidad" value={2} max={2} onChange={() => {}} />);

    expect(screen.getByRole('button', { name: 'Más. Cantidad' })).toBeDisabled();
  });

  it('moves by its step, stays inside the limits and formats the value', async () => {
    const onChange = jest.fn();
    await render(
      <QuantityStepper
        label="Preparación"
        value={118}
        min={0}
        max={120}
        step={5}
        format={(n) => `${n} min`}
        onChange={onChange}
      />,
    );

    expect(screen.getByText('118 min')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Más. Preparación' }));
    expect(onChange).toHaveBeenLastCalledWith(120);
    await fireEvent.press(screen.getByRole('button', { name: 'Menos. Preparación' }));
    expect(onChange).toHaveBeenLastCalledWith(113);
  });
});

describe('QuantityStepper typed value', () => {
  it('snaps to the nearest multiple of the step inside the limits', () => {
    expect(snapToStep('32', 5, 0, 120)).toBe(30);
    expect(snapToStep('33', 5, 0, 120)).toBe(35);
    expect(snapToStep('0', 5, 0, 120)).toBe(0);
    expect(snapToStep('500', 5, 0, 120)).toBe(120);
    expect(snapToStep('', 5, 0, 120)).toBeNull();
  });

  it('commits the typed number when the field loses focus', async () => {
    const onChange = jest.fn();
    await render(
      <QuantityStepper
        label="Preparación"
        value={30}
        min={0}
        max={120}
        step={5}
        format={(n) => `${n} min`}
        typeable
        onChange={onChange}
      />,
    );
    const input = screen.getByLabelText('Preparación');

    await fireEvent(input, 'focus');
    await fireEvent.changeText(input, '7');
    await fireEvent(input, 'blur');

    expect(onChange).toHaveBeenLastCalledWith(5);
  });
});
