import { fireEvent, render, screen } from '@testing-library/react-native';

import { ConfirmModal } from './ConfirmModal';

async function renderModal(overrides: { busy?: boolean } = {}) {
  const onConfirm = jest.fn();
  const onClose = jest.fn();
  await render(
    <ConfirmModal
      title="¿Desvincular Google?"
      message="Seguís entrando con un código por mail."
      confirmLabel="Sí, desvincular"
      dismissLabel="No, dejarla"
      onConfirm={onConfirm}
      onClose={onClose}
      {...overrides}
    />,
  );
  return { onConfirm, onClose };
}

describe('ConfirmModal', () => {
  it('shows the title, the message and the two answers', async () => {
    const { onConfirm, onClose } = await renderModal();

    expect(await screen.findByText('¿Desvincular Google?')).toBeOnTheScreen();
    expect(screen.getByText('Seguís entrando con un código por mail.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Sí, desvincular' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByRole('button', { name: 'No, dejarla' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes with the X at the top right', async () => {
    const { onClose } = await renderModal();

    // The dimmed backdrop is also a "Cerrar" button: the X inside the card is the last one.
    const closeButtons = await screen.findAllByRole('button', { name: 'Cerrar' });
    const xButton = closeButtons.at(-1);
    if (!xButton) throw new Error('No se encontró la X');
    await fireEvent.press(xButton);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('does not let the X close it while working', async () => {
    await renderModal({ busy: true });

    const closeButtons = await screen.findAllByRole('button', { name: 'Cerrar' });
    expect(closeButtons.some((button) => button.props.accessibilityState?.disabled === true)).toBe(
      true,
    );
  });
});
