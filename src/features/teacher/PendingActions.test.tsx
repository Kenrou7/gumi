import { fireEvent, render, screen } from '@testing-library/react-native';

import { ToastProvider } from '@/ui/toast/ToastProvider';

import { PendingActions } from './PendingActions';
import { approveRequest } from './teacherApi';

jest.mock('@/lib/supabase/client', () => ({ getSupabase: () => ({}) }));
jest.mock('@/features/vocabulary/useOwnVocabulary', () => ({
  useOwnVocabulary: () => ({ bookable: { singular: 'turno', plural: 'turnos' } }),
}));
jest.mock('./teacherApi', () => ({
  approveRequest: jest.fn().mockResolvedValue(undefined),
  rejectRequest: jest.fn(),
  validateRequest: jest.fn(),
}));

const OPTIONS = [{ id: 'single', label: 'Clase suelta', quantity: 1, days: 30, people: 1 }];

async function renderActions(onResolved = jest.fn().mockResolvedValue(undefined)) {
  await render(
    <ToastProvider>
      <PendingActions
        bookingId="b1"
        fullName="Ana"
        options={OPTIONS}
        credits={0}
        onResolved={onResolved}
      />
    </ToastProvider>,
  );
  return onResolved;
}

describe('PendingActions', () => {
  beforeEach(() => jest.clearAllMocks());

  it('edits the pack in a modal, not inline, and the X closes it', async () => {
    await renderActions();
    expect(screen.queryByLabelText('Créditos')).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Editar' }));
    expect(screen.getByLabelText('Créditos')).toBeTruthy();

    await fireEvent.press(screen.getAllByRole('button', { name: 'Cerrar' }).at(-1)!);
    expect(screen.queryByLabelText('Créditos')).toBeNull();
  });

  it('approves with the edited quantity and days', async () => {
    const onResolved = await renderActions();
    await fireEvent.press(screen.getByRole('button', { name: 'Editar' }));
    await fireEvent.changeText(screen.getByLabelText('Créditos'), '4');
    await fireEvent.changeText(screen.getByLabelText('Vencen en (días)'), '60');

    await fireEvent.press(screen.getAllByRole('button', { name: 'Aprobar' }).at(-1)!);

    expect(approveRequest).toHaveBeenCalledWith(expect.anything(), 'b1', {
      quantity: 4,
      days: 60,
    });
    expect(onResolved).toHaveBeenCalledWith('Aprobamos a Ana con 4 créditos.');
  });
});
