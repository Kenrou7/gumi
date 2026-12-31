import { fireEvent, render, screen } from '@testing-library/react-native';

import type { PaymentInfo } from '@/features/payment/paymentApi';

import { ToastProvider } from '@/ui/toast/ToastProvider';

import { BuyCreditsView } from './BuyCreditsView';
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
const INFO: PaymentInfo = {
  paymentKey: 'gumi.estudio',
  holderName: 'Profe Gumi',
  whatsapp: '5491155551234',
  instructions: '',
};

async function renderBuy(paymentInfo: PaymentInfo | null = INFO) {
  const onConfirm = jest.fn();
  await render(
    <ToastProvider>
      <BuyCreditsView
        word={CLASE}
        credits={3}
        options={OPTIONS}
        paymentInfo={paymentInfo}
        busy={false}
        onConfirm={onConfirm}
        onBack={jest.fn()}
      />
    </ToastProvider>,
  );
  return onConfirm;
}

describe('BuyCreditsView', () => {
  it('shows current credits and the options, special packs apart', async () => {
    await renderBuy();
    expect(screen.getByText(/Ahora tenés 3 créditos/)).toBeTruthy();
    expect(screen.getByRole('radio', { name: /1 clase/ })).toBeTruthy();
    expect(screen.getByRole('radio', { name: /pack de 4/ })).toBeTruthy();
    expect(screen.getByText('Packs especiales')).toBeTruthy();
    expect(screen.getByRole('radio', { name: /Pack Pareja/ })).toBeTruthy();
  });

  it('says how many classes each pack includes and how much it saves per class', async () => {
    await renderBuy();
    expect(screen.getByText('$ 110.000 · 4 clases')).toBeTruthy();
    expect(
      screen.getByText('$ 27.500 por clase · ahorrás 8 % ($ 2.500 menos por clase)'),
    ).toBeTruthy();
    expect(screen.getByText('$ 50.000 · 2 clases × 2 personas = 4 clases')).toBeTruthy();
    expect(screen.getByText(/\$ 12\.500 por clase por persona · ahorrás 58 %/)).toBeTruthy();
  });

  it('cannot confirm until an option is picked, then confirms that option', async () => {
    const onConfirm = await renderBuy();
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar y ver cómo pagar' }));
    expect(onConfirm).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByRole('radio', { name: /pack de 4/ }));
    expect(screen.getByLabelText('Total a pagar: $ 110.000')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar y ver cómo pagar' }));
    expect(onConfirm).toHaveBeenCalledWith(expect.objectContaining({ id: 'pack4' }));
  });

  it('asks to choose in the bar, and shows no payment data', async () => {
    await renderBuy();
    expect(screen.getByText('Elegí qué comprar')).toBeTruthy();
    expect(screen.queryByText('Datos de pago')).toBeNull();
    expect(screen.queryByText('gumi.estudio')).toBeNull();
    await fireEvent.press(screen.getByRole('radio', { name: /pack de 4/ }));
    expect(screen.queryByText('Elegí qué comprar')).toBeNull();
  });

  it('comes with the only option already chosen', async () => {
    const onConfirm = jest.fn();
    await render(
      <ToastProvider>
        <BuyCreditsView
          word={CLASE}
          credits={0}
          options={[OPTIONS[1] as PricedOption]}
          paymentInfo={INFO}
          busy={false}
          onConfirm={onConfirm}
          onBack={jest.fn()}
        />
      </ToastProvider>,
    );
    expect(screen.getByLabelText('Total a pagar: $ 110.000')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar y ver cómo pagar' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('blocks the purchase when the teacher has not loaded payment data', async () => {
    const onConfirm = await renderBuy(null);
    await fireEvent.press(screen.getByRole('radio', { name: /pack de 4/ }));
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar y ver cómo pagar' }));
    expect(onConfirm).not.toHaveBeenCalled();
    expect(screen.getByText(/no se puede confirmar la compra/)).toBeTruthy();
  });
});
