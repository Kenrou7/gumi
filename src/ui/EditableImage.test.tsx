import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { EditableImage, type ImageOption } from './EditableImage';
import { type EditableImageTexts, tapLabel, tapOpensPicker } from './editableImageLogic';

const TEXTS: EditableImageTexts = {
  openLabel: 'Logo del comercio, tocá para cambiarlo',
  uploadLabel: 'Subir logo',
  changeLabel: 'Cambiar logo',
  removeLabel: 'Quitar logo',
  removeQuestion: '¿Quitar el logo?',
  keepLabel: 'No, dejarlo',
};

async function renderImage(uri: string | null, extraOptions: ImageOption[] = []) {
  const onPick = jest.fn();
  const onRemove = jest.fn();
  await render(
    <EditableImage
      uri={uri}
      title="Estudio Gumi"
      size={88}
      texts={TEXTS}
      busy={false}
      onPick={onPick}
      onRemove={onRemove}
      extraOptions={extraOptions}
    >
      <Text>EG</Text>
    </EditableImage>,
  );
  return { onPick, onRemove };
}

describe('editableImageLogic', () => {
  it('opens the picker straight away only when there is nothing to show or choose', () => {
    expect(tapOpensPicker(false, 0)).toBe(true);
    expect(tapOpensPicker(false, 1)).toBe(false);
    expect(tapOpensPicker(true, 0)).toBe(false);
  });

  it('names the picture by what tapping it does', () => {
    expect(tapLabel(true, TEXTS)).toBe('Logo del comercio, tocá para cambiarlo');
    expect(tapLabel(false, TEXTS)).toBe('Subir logo');
  });
});

describe('EditableImage', () => {
  it('opens the picture big with Cambiar and Quitar', async () => {
    const { onPick } = await renderImage('http://x/l.jpg');

    await fireEvent.press(screen.getByRole('button', { name: TEXTS.openLabel }));
    expect(screen.getByRole('header', { name: 'Estudio Gumi' })).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Cambiar logo' }));
    expect(onPick).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('header', { name: 'Estudio Gumi' })).toBeNull();
  });

  it('asks before removing, and keeping it removes nothing', async () => {
    const { onRemove } = await renderImage('http://x/l.jpg');

    await fireEvent.press(screen.getByRole('button', { name: TEXTS.openLabel }));
    await fireEvent.press(screen.getByRole('button', { name: 'Quitar logo' }));
    expect(screen.getByText('¿Quitar el logo?')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'No, dejarlo' }));
    expect(onRemove).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Quitar logo' })).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Quitar logo' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Sí, quitar' }));
    expect(onRemove).toHaveBeenCalledTimes(1);
  });

  it('without a picture, tapping the empty spot goes straight to uploading', async () => {
    const { onPick } = await renderImage(null);

    await fireEvent.press(screen.getByRole('button', { name: 'Subir logo' }));

    expect(onPick).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('header')).toBeNull();
  });

  it('without a picture but with other options, lists them (no Quitar)', async () => {
    const useGoogle = jest.fn();
    await renderImage(null, [
      { icon: 'logo-google', label: 'Usar mi foto de Google', onPress: useGoogle },
    ]);

    await fireEvent.press(screen.getByRole('button', { name: 'Subir logo' }));
    // The empty picture itself and the option in the menu.
    expect(screen.getAllByRole('button', { name: 'Subir logo' })).toHaveLength(2);
    expect(screen.queryByRole('button', { name: 'Quitar logo' })).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Usar mi foto de Google' }));
    expect(useGoogle).toHaveBeenCalledTimes(1);
  });
});
