import { fireEvent, render, screen } from '@testing-library/react-native';

import { ReadField } from './ReadField';

describe('ReadField', () => {
  it('shows the saved value as text, with a pencil that starts editing', async () => {
    const onEdit = jest.fn();
    await render(<ReadField label="Teléfono" value="+54 9 11 5555-1234" onEdit={onEdit} />);

    expect(screen.getByText('+54 9 11 5555-1234')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Editar teléfono' }));

    expect(onEdit).toHaveBeenCalledTimes(1);
  });

  it('shows a placeholder when nothing is saved', async () => {
    await render(<ReadField label="Teléfono" value="" onEdit={jest.fn()} />);

    expect(screen.getByText('Sin cargar')).toBeOnTheScreen();
  });
});
