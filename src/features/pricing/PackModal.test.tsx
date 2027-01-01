import { render, screen } from '@testing-library/react-native';

import { PackModal } from './PackModal';
import type { PriceOption } from './pricingApi';

const CLASE = { singular: 'clase', plural: 'clases', gender: 'f' } as const;
const ALUMNO = { singular: 'alumno', plural: 'alumnos', gender: 'm' } as const;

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

function renderView(option: PriceOption) {
  return render(
    <PackModal
      pack={option}
      initialMode="view"
      singlePrice={30000}
      bookable={CLASE}
      booker={ALUMNO}
      onSave={jest.fn()}
      onToggleActive={jest.fn()}
      onDelete={jest.fn()}
      onClose={jest.fn()}
    />,
  );
}

describe('PackModal details', () => {
  it('shows the plain class count for an ordinary pack', async () => {
    await renderView(pack);
    expect(screen.getByText('4 clases')).toBeTruthy();
  });

  it('shows the classes × people = total line for a couple pack', async () => {
    await renderView({ ...pack, peoplePerClass: 2 });
    expect(screen.getByText('4 clases × 2 personas = 8 clases')).toBeTruthy();
  });
});
