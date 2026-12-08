import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Pressable, Text } from 'react-native';

import { ToastProvider, useToast } from './ToastProvider';
import { TOAST_DURATION_MS } from './toastQueue';

function Trigger({ tone }: { tone: 'success' | 'error' }) {
  const toast = useToast();
  return (
    <Pressable accessibilityRole="button" onPress={() => toast('Reservaste tu lugar.', tone)}>
      <Text>Mostrar</Text>
    </Pressable>
  );
}

describe('ToastProvider', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('shows a toast and hides it after its duration', async () => {
    await render(
      <ToastProvider>
        <Trigger tone="success" />
      </ToastProvider>,
    );

    await fireEvent.press(screen.getByRole('button', { name: 'Mostrar' }));
    expect(screen.getByText('Reservaste tu lugar.')).toBeTruthy();

    await act(() => jest.advanceTimersByTime(TOAST_DURATION_MS.success));
    expect(screen.queryByText('Reservaste tu lugar.')).toBeNull();
  });

  it('announces errors as alerts and closes them on tap', async () => {
    await render(
      <ToastProvider>
        <Trigger tone="error" />
      </ToastProvider>,
    );

    await fireEvent.press(screen.getByRole('button', { name: 'Mostrar' }));
    await fireEvent.press(screen.getByRole('alert'));

    expect(screen.queryByText('Reservaste tu lugar.')).toBeNull();
  });

  it('fails loudly when used outside the provider', () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<Trigger tone="success" />)).rejects.toThrow('ToastProvider');
  });
});
