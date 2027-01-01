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

  it('has no picker or preset options', async () => {
    await render(<TimeField label="Hora de inicio" value="10:15" onChange={() => {}} />);

    expect(screen.queryByRole('button')).toBeNull();
  });
});

describe('DurationField', () => {
  it('shows the stored minutes as hours and minutes boxes', async () => {
    await render(<DurationField label="Duración" value="100" onChange={() => {}} />);

    expect(screen.getByLabelText('Duración: horas').props.value).toBe('1');
    expect(screen.getByLabelText('Duración: minutos').props.value).toBe('40');
  });

  it('stores hours and minutes as minutes', async () => {
    const onChange = jest.fn();
    await render(<DurationField label="Duración" value="100" onChange={onChange} />);

    await fireEvent.changeText(screen.getByLabelText('Duración: horas'), '2');
    expect(onChange).toHaveBeenLastCalledWith('160');

    await fireEvent.changeText(screen.getByLabelText('Duración: minutos'), '15');
    expect(onChange).toHaveBeenLastCalledWith('75');
  });

  it('has no preset options', async () => {
    await render(<DurationField label="Duración" value="" onChange={() => {}} />);

    expect(screen.queryByRole('radio')).toBeNull();
  });
});
