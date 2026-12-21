import { fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';

import { LegalConsent } from './LegalConsent';
import { LegalDocumentScreen } from './LegalDocumentScreen';

const mockRouter = { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn() };
jest.mock('expo-router', () => ({ useRouter: () => mockRouter }));

beforeEach(() => jest.clearAllMocks());

describe('LegalDocumentScreen', () => {
  it('shows the title and the version date, with no draft notice', async () => {
    await render(<LegalDocumentScreen kind="privacy" />);

    expect(screen.getByRole('header', { name: 'Política de privacidad' })).toBeTruthy();
    expect(screen.getByText('Versión del 22 de diciembre de 2026')).toBeTruthy();
    expect(screen.queryByText('Borrador en revisión legal')).toBeNull();
  });

  it('numbers the clauses', async () => {
    await render(<LegalDocumentScreen kind="terms" />);

    expect(screen.getByRole('header', { name: '1. Quiénes somos y qué es Gumi' })).toBeTruthy();
  });

  it('links to the other document', async () => {
    await render(<LegalDocumentScreen kind="terms" />);

    await fireEvent.press(screen.getByRole('link', { name: 'Política de privacidad' }));

    expect(mockRouter.push).toHaveBeenCalledWith('/privacidad');
  });

  it.each([
    [true, 'back'],
    [false, 'replace'],
  ] as const)('"Volver" with history=%s uses router.%s', async (hasHistory, method) => {
    mockRouter.canGoBack.mockReturnValue(hasHistory);
    await render(<LegalDocumentScreen kind="terms" />);

    await fireEvent.press(screen.getByRole('button', { name: 'Volver' }));

    expect(mockRouter[method]).toHaveBeenCalled();
  });
});

function ControlledConsent(props: { error?: string; isUpdate?: boolean }) {
  const [checked, setChecked] = useState(false);
  return <LegalConsent checked={checked} onChange={setChecked} {...props} />;
}

describe('LegalConsent', () => {
  const SIGN_UP_LABEL =
    'Soy mayor de 18 años, acepto los Términos y condiciones y autorizo el uso de mis datos de acuerdo a la Política de privacidad.';

  it('starts unchecked and toggles when pressed', async () => {
    await render(<ControlledConsent />);
    const checkbox = screen.getByRole('checkbox', { name: SIGN_UP_LABEL });

    expect(checkbox).not.toBeChecked();
    await fireEvent.press(checkbox);
    expect(checkbox).toBeChecked();
  });

  it('links to each document', async () => {
    await render(<ControlledConsent />);

    await fireEvent.press(screen.getByRole('link', { name: 'Términos y condiciones' }));
    expect(mockRouter.push).toHaveBeenCalledWith('/terminos');

    await fireEvent.press(screen.getByRole('link', { name: 'Política de privacidad' }));
    expect(mockRouter.push).toHaveBeenCalledWith('/privacidad');
  });

  it('shows the error until the user accepts', async () => {
    await render(<ControlledConsent error="Tenés que aceptar para seguir." />);

    expect(screen.getByText('Tenés que aceptar para seguir.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('checkbox'));
    expect(screen.queryByText('Tenés que aceptar para seguir.')).toBeNull();
  });

  it('says the age and the new version in the re-acceptance', async () => {
    await render(<LegalConsent checked={false} onChange={() => {}} isUpdate />);

    expect(
      screen.getByRole('checkbox', {
        name: 'Soy mayor de 18 años, acepto la nueva versión de los Términos y condiciones y autorizo el uso de mis datos de acuerdo a la Política de privacidad.',
      }),
    ).toBeTruthy();
  });
});
