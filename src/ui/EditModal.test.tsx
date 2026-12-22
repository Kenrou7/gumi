import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { EditModal } from './EditModal';
import { SectionHeader } from './SectionHeader';

describe('EditModal', () => {
  it('shows its fields with Aceptar and Cancelar', async () => {
    const onAccept = jest.fn();
    const onCancel = jest.fn();
    await render(
      <EditModal title="Editar datos" onAccept={onAccept} onCancel={onCancel}>
        <Text>Campo</Text>
      </EditModal>,
    );

    expect(screen.getByText('Campo')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Aceptar' }));
    expect(onAccept).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});

describe('SectionHeader', () => {
  it('has one pencil named after the section', async () => {
    const onEdit = jest.fn();
    await render(
      <SectionHeader title="Cómo te pagan" editLabel="Editar cómo te pagan" onEdit={onEdit} />,
    );

    await fireEvent.press(screen.getByRole('button', { name: 'Editar cómo te pagan' }));
    expect(onEdit).toHaveBeenCalledTimes(1);
  });
});
