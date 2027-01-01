import { fireEvent, render, screen } from '@testing-library/react-native';

import { SetupChecklist } from './SetupChecklist';

const CLASE = { singular: 'clase', plural: 'clases', gender: 'f' } as const;

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));

const WORDS = {
  booker: { singular: 'alumno', plural: 'alumnos', gender: 'm' },
  bookable: CLASE,
} as const;
const none = { hasClasses: false, hasPrice: false, hasPayment: false };

describe('SetupChecklist', () => {
  beforeEach(() => mockPush.mockClear());

  it('opens the new-class form in place from "Clases en la agenda"', async () => {
    const onAddClass = jest.fn();
    await render(<SetupChecklist facts={none} vocabulary={WORDS} onAddClass={onAddClass} />);

    await fireEvent.press(screen.getByRole('link', { name: /Cargar horarios/ }));

    expect(onAddClass).toHaveBeenCalledTimes(1);
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('leads price and payment to their field in Datos del comercio', async () => {
    await render(<SetupChecklist facts={none} vocabulary={WORDS} onAddClass={jest.fn()} />);

    await fireEvent.press(screen.getByRole('link', { name: /Cargar precios/ }));
    await fireEvent.press(screen.getByRole('link', { name: /Cargar datos de cobro/ }));

    expect(mockPush.mock.calls).toEqual([
      ['/comercio/datos?abrir=precio'],
      ['/comercio/datos?abrir=cobro'],
    ]);
  });

  it('keeps done steps tappable while something is missing', async () => {
    const onAddClass = jest.fn();
    await render(
      <SetupChecklist
        facts={{ ...none, hasClasses: true }}
        vocabulary={WORDS}
        onAddClass={onAddClass}
      />,
    );

    expect(screen.queryByRole('link', { name: /Cargar horarios/ })).toBeNull();
    expect(screen.getAllByRole('link')).toHaveLength(3);
    await fireEvent.press(screen.getByRole('link', { name: /Clases en la agenda · Hecho/ }));
    expect(onAddClass).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('link', { name: /Cargar precios/ }).props.accessibilityHint).toBe(
      'Lleva a Precios, al precio por clase suelta',
    );
  });

  it('disappears when the three steps are done', async () => {
    await render(
      <SetupChecklist
        facts={{ hasClasses: true, hasPrice: true, hasPayment: true }}
        vocabulary={WORDS}
        onAddClass={jest.fn()}
      />,
    );

    expect(screen.queryByText('Para abrir reservas')).toBeNull();
  });
});
