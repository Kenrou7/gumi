import { fireEvent, render, screen } from '@testing-library/react-native';

import type { PaymentInfo } from '@/features/payment/paymentApi';

import { ToastProvider } from '@/ui/toast/ToastProvider';

import { CheckoutView } from './CheckoutView';
import type { PricedOption } from './checkoutLogic';

const CLASE = { singular: 'clase', plural: 'clases', gender: 'f' } as const;

const OPTIONS: PricedOption[] = [
  { id: 'single', kind: 'single', quantity: 1, priceArs: 30000 },
  { id: 'pack4', kind: 'pack', quantity: 4, priceArs: 110000 },
  {
    id: 'couple',
    kind: 'pack',
    quantity: 2,
    priceArs: 50000,
    name: 'Pack Pareja',
    isSpecial: true,
    peoplePerClass: 2,
  },
];
const CLASSES = [{ title: 'Yoga A', startsAt: '2027-01-12T13:00:00Z' }];
const INFO: PaymentInfo = {
  paymentKey: 'gumi.estudio',
  holderName: 'Profe Gumi',
  whatsapp: '5491155551234',
  instructions: 'Poné tu nombre en el motivo',
};

function renderCheckout(overrides: { credits?: number; paymentInfo?: PaymentInfo | null }) {
  const onConfirm = jest.fn();
  const view = (
    <ToastProvider>
      <CheckoutView
        word={CLASE}
        classes={CLASSES}
        credits={overrides.credits ?? 0}
        options={OPTIONS}
        paymentInfo={overrides.paymentInfo === undefined ? INFO : overrides.paymentInfo}
        busy={false}
        onConfirm={onConfirm}
        onBack={jest.fn()}
      />
    </ToastProvider>
  );
  return { onConfirm, view };
}

describe('CheckoutView without credits', () => {
  it('shows what is paid, the total in the bar and what happens next, without payment data', async () => {
    await render(renderCheckout({}).view);

    expect(screen.getByText(/Yoga A/)).toBeTruthy();
    await fireEvent.press(screen.getByRole('radio', { name: /1 clase/ }));
    expect(screen.getByLabelText('Total a pagar: $ 30.000')).toBeTruthy();
    expect(screen.getByText(/se libera 2 h antes de la clase/)).toBeTruthy();
    expect(screen.queryByText('Datos de pago')).toBeNull();
    expect(screen.queryByText('gumi.estudio')).toBeNull();
    expect(screen.queryByText('Profe Gumi')).toBeNull();
    expect(screen.queryByText(/todavía no cargó cómo cobrar/)).toBeNull();
  });

  it('asks to choose how to pay in the bar until something is chosen', async () => {
    await render(renderCheckout({}).view);

    expect(screen.getByText('Elegí cómo pagar')).toBeTruthy();
    await fireEvent.press(screen.getByRole('radio', { name: /Pack Pareja/ }));

    expect(screen.queryByText('Elegí cómo pagar')).toBeNull();
    expect(screen.getByLabelText('Total a pagar: $ 50.000')).toBeTruthy();
  });

  it('comes with the only way to pay already chosen', async () => {
    const onConfirm = jest.fn();
    await render(
      <ToastProvider>
        <CheckoutView
          word={CLASE}
          classes={CLASSES}
          credits={0}
          options={[OPTIONS[0] as PricedOption]}
          paymentInfo={INFO}
          busy={false}
          onConfirm={onConfirm}
          onBack={jest.fn()}
        />
      </ToastProvider>,
    );

    expect(screen.getByLabelText('Total a pagar: $ 30.000')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar y ver cómo pagar' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('warns and blocks the confirmation when the teacher has no payment data', async () => {
    const { onConfirm, view } = renderCheckout({ paymentInfo: null });
    await render(view);

    expect(screen.getByText(/todavía no cargó cómo cobrar/)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar y ver cómo pagar' }));
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('confirms with the chosen plan when there is payment data', async () => {
    const { onConfirm, view } = renderCheckout({});
    await render(view);

    await fireEvent.press(screen.getByRole('radio', { name: /1 clase/ }));
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar y ver cómo pagar' }));

    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('does not choose for the person: confirming waits until they pick', async () => {
    const { onConfirm, view } = renderCheckout({});
    await render(view);

    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar y ver cómo pagar' }));

    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('highlights the pack that saves the most next to the single class', async () => {
    await render(renderCheckout({}).view);

    // 30.000 single vs 110.000 for 4 → saves 8 %.
    const best = screen.getByRole('radio', {
      name: /pack de 4.*ahorrás 8 %.*la opción que más conviene/,
    });
    await fireEvent.press(best);
    expect(screen.getByLabelText('Total a pagar: $ 110.000')).toBeTruthy();
  });
});

describe('CheckoutView with enough credits', () => {
  it('does not ask for payment data', async () => {
    await render(renderCheckout({ credits: 1 }).view);

    expect(screen.queryByText('Datos de pago')).toBeNull();
    expect(screen.getByRole('button', { name: 'Confirmar reserva' })).toBeTruthy();
  });
});
