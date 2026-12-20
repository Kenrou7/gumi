import { fireEvent, render, screen } from '@testing-library/react-native';

import { PackRow } from './PackRow';
import type { PriceOption } from './pricingApi';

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

function renderRow(canMoveUp: boolean, canMoveDown: boolean, onMove = jest.fn()) {
  return render(
    <PackRow
      pack={pack}
      singlePrice={30000}
      canMoveUp={canMoveUp}
      canMoveDown={canMoveDown}
      onEdit={jest.fn()}
      onToggleActive={jest.fn()}
      onMove={onMove}
    />,
  );
}

const up = { name: 'Mover Pack de 4 más arriba' };
const down = { name: 'Mover Pack de 4 más abajo' };

describe('PackRow reorder arrows', () => {
  it('shows no arrows when it is the only pack', async () => {
    await renderRow(false, false);

    expect(screen.queryByRole('button', up)).toBeNull();
    expect(screen.queryByRole('button', down)).toBeNull();
  });

  it('hides "up" on the first pack and moves it down', async () => {
    const onMove = jest.fn();
    await renderRow(false, true, onMove);

    expect(screen.queryByRole('button', up)).toBeNull();
    await fireEvent.press(screen.getByRole('button', down));
    expect(onMove).toHaveBeenCalledWith(1);
  });

  it('hides "down" on the last pack and moves it up', async () => {
    const onMove = jest.fn();
    await renderRow(true, false, onMove);

    expect(screen.queryByRole('button', down)).toBeNull();
    await fireEvent.press(screen.getByRole('button', up));
    expect(onMove).toHaveBeenCalledWith(-1);
  });
});
