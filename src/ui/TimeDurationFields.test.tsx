import { fireEvent, render, screen } from '@testing-library/react-native';

import { DurationField } from './DurationField';
import { TimeField } from './TimeField';

describe('TimeField', () => {
  it('puts the colon while typing', async () => {
    const onChange = jest.fn();
    await render(<TimeField label="Hora de inicio" value="" onChange={onChange} />);

    await fireEvent.changeText(screen.getByLabelText('Hora de inicio'), '1530');

    expect(onChange).toHaveBeenCalledWith('15:30');
  });

  it('picks the hour and the minutes from the grids, keeping the other part', async () => {
    const onChange = jest.fn();
    await render(<TimeField label="Hora de inicio" value="10:15" onChange={onChange} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Abrir el selector de hora' }));
    await fireEvent.press(screen.getByRole('button', { name: '18 horas' }));
    expect(onChange).toHaveBeenLastCalledWith('18:15');

    await fireEvent.press(screen.getByRole('button', { name: '45 minutos' }));
    expect(onChange).toHaveBeenLastCalledWith('10:45');
  });

  it('offers steps of 5 minutes under "Más"', async () => {
    await render(<TimeField label="Hora de inicio" value="" onChange={() => {}} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Abrir el selector de hora' }));
    expect(screen.queryByRole('button', { name: '5 minutos' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Más minutos' }));

    expect(screen.getByRole('button', { name: '5 minutos' })).toBeTruthy();
  });
});

describe('DurationField', () => {
  it('stores a quick option in minutes', async () => {
    const onChange = jest.fn();
    await render(<DurationField label="Duración" value="60" onChange={onChange} />);

    await fireEvent.press(screen.getByRole('radio', { name: '1 h 15 min' }));

    expect(onChange).toHaveBeenCalledWith('75');
  });

  it('marks the current option as checked', async () => {
    await render(<DurationField label="Duración" value="90" onChange={() => {}} />);

    expect(screen.getByRole('radio', { name: '1 h 30 min' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Otra' })).not.toBeChecked();
  });

  it('shows hours and minutes boxes for a value that is not a quick option', async () => {
    const onChange = jest.fn();
    await render(<DurationField label="Duración" value="100" onChange={onChange} />);

    expect(screen.getByRole('radio', { name: 'Otra' })).toBeChecked();
    expect(screen.getByLabelText('Duración: horas').props.value).toBe('1');
    expect(screen.getByLabelText('Duración: minutos').props.value).toBe('40');

    await fireEvent.changeText(screen.getByLabelText('Duración: horas'), '2');
    expect(onChange).toHaveBeenCalledWith('160');
  });

  it('uses the options it is given (preparation)', async () => {
    await render(
      <DurationField label="Preparación" value="" onChange={() => {}} options={[0, 5]} />,
    );

    expect(screen.getByRole('radio', { name: '0 min' })).toBeTruthy();
    expect(screen.queryByRole('radio', { name: '1 h' })).toBeNull();
  });
});
