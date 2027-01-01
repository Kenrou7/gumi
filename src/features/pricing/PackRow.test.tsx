import { fireEvent, render, screen } from '@testing-library/react-native';

import { PackRow } from './PackRow';
import type { PriceOption } from './pricingApi';

const CLASE = { singular: 'clase', plural: 'clases', gender: 'f' } as const;

const pack: PriceOption = {
  id: 'p4',
  kind: 'pack',
  quantity: 4,
  priceArs: 110000,
  validityDays: 30,
  active: true,
  name: 'Pack de 4',
  conditions: null,
  isSpecial: false,
  peoplePerClass: 1,
};

function renderRow(
  props: {
    ordering?: boolean;
    canMoveUp?: boolean;
    canMoveDown?: boolean;
    pack?: PriceOption;
  } = {},
  handlers: { onMove?: jest.Mock; onOpenMenu?: jest.Mock } = {},
) {
  return render(
    <PackRow
      word={CLASE}
      pack={props.pack ?? pack}
      ordering={props.ordering ?? false}
      canMoveUp={props.canMoveUp ?? false}
      canMoveDown={props.canMoveDown ?? false}
      onOpenMenu={handlers.onOpenMenu ?? jest.fn()}
      onMove={handlers.onMove ?? jest.fn()}
    />,
  );
}

const up = { name: 'Mover Pack de 4 más arriba' };
const down = { name: 'Mover Pack de 4 más abajo' };

describe('PackRow', () => {
  it('shows only name, classes and price in one compact line', async () => {
    await renderRow();

    expect(screen.getByText('Pack de 4')).toBeTruthy();
    expect(screen.getByText('4 clases · $ 110.000')).toBeTruthy();
    expect(screen.queryByText(/por clase/)).toBeNull();
    expect(screen.queryByText(/vence/)).toBeNull();
  });

  it('adds the people per class for a couple pack', async () => {
    await renderRow({ pack: { ...pack, peoplePerClass: 2 } });

    expect(screen.getByText('4 clases · $ 110.000 · 2 personas por clase')).toBeTruthy();
  });

  it('says when the pack is deactivated', async () => {
    await renderRow({ pack: { ...pack, active: false } });

    expect(screen.getByText('Desactivado')).toBeTruthy();
  });

  it('opens its menu with a button that names the pack', async () => {
    const onOpenMenu = jest.fn();
    await renderRow({}, { onOpenMenu });

    await fireEvent.press(screen.getByRole('button', { name: 'Más opciones de Pack de 4' }));
    expect(onOpenMenu).toHaveBeenCalled();
    expect(screen.queryByRole('button', up)).toBeNull();
  });
});

describe('PackRow ordering mode', () => {
  it('hides the menu and shows no arrows when it is the only pack', async () => {
    await renderRow({ ordering: true });

    expect(screen.queryByRole('button', { name: /Más opciones/ })).toBeNull();
    expect(screen.queryByRole('button', up)).toBeNull();
    expect(screen.queryByRole('button', down)).toBeNull();
  });

  it('hides "up" on the first pack and moves it down', async () => {
    const onMove = jest.fn();
    await renderRow({ ordering: true, canMoveDown: true }, { onMove });

    expect(screen.queryByRole('button', up)).toBeNull();
    await fireEvent.press(screen.getByRole('button', down));
    expect(onMove).toHaveBeenCalledWith(1);
  });

  it('hides "down" on the last pack and moves it up', async () => {
    const onMove = jest.fn();
    await renderRow({ ordering: true, canMoveUp: true }, { onMove });

    expect(screen.queryByRole('button', down)).toBeNull();
    await fireEvent.press(screen.getByRole('button', up));
    expect(onMove).toHaveBeenCalledWith(-1);
  });
});
