import { fireEvent, render, screen } from '@testing-library/react-native';

import { IconButton } from './IconButton';

describe('IconButton', () => {
  it('is found by its accessible name and runs the action', async () => {
    const onPress = jest.fn();
    await render(<IconButton icon="trash-outline" label="Borrar horario" onPress={onPress} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Borrar horario' }));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('does nothing while disabled', async () => {
    const onPress = jest.fn();
    await render(<IconButton icon="pencil" label="Editar" onPress={onPress} disabled />);

    await fireEvent.press(screen.getByRole('button', { name: 'Editar' }));

    expect(onPress).not.toHaveBeenCalled();
  });
});
