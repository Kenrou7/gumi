import { fireEvent, render, screen } from '@testing-library/react-native';
import { useEffect, useState } from 'react';

import { withQueries } from '@/lib/query/testing';

import { WordPicker } from './WordPicker';
import type { Word } from './vocabulary';

jest.mock('@/lib/supabase/client', () => ({ getSupabase: () => ({}) }));
jest.mock('./vocabularyApi', () => ({
  loadWordOptions: jest.fn().mockResolvedValue([
    { singular: 'turno', plural: 'turnos', gender: 'm' },
    { singular: 'clase', plural: 'clases', gender: 'f' },
  ]),
}));

const PREVIEWS = [
  { template: 'Tu {word} fue cancelad{a/o}', count: 1 },
  { template: 'Te quedan {n} {word}', count: 3 },
] as const;

let latest: Word;

function Harness({ initial }: { initial: Word }) {
  const [word, setWord] = useState(initial);
  useEffect(() => {
    latest = word;
  }, [word]);
  return (
    <WordPicker
      kind="bookable"
      label="Qué se reserva"
      value={word}
      onChange={setWord}
      previews={PREVIEWS}
    />
  );
}

const TURNO: Word = { singular: 'turno', plural: 'turnos', gender: 'm' };

describe('WordPicker', () => {
  it('picks a menu word and previews real sentences with its agreement', async () => {
    await render(withQueries(<Harness initial={TURNO} />));
    expect(await screen.findByText('Tu turno fue cancelado')).toBeTruthy();
    expect(screen.getByText('Te quedan 3 turnos')).toBeTruthy();

    await fireEvent.press(await screen.findByRole('radio', { name: 'Clases' }));
    expect(latest).toEqual({ singular: 'clase', plural: 'clases', gender: 'f' });
    expect(screen.getByText('Tu clase fue cancelada')).toBeTruthy();
  });

  it('"Otra…" proposes the plural and the gender, and both stay editable', async () => {
    await render(withQueries(<Harness initial={TURNO} />));
    await fireEvent.press(await screen.findByRole('radio', { name: 'Otra…' }));

    await fireEvent.changeText(screen.getByLabelText('Singular'), 'práctica');
    expect(latest).toEqual({ singular: 'práctica', plural: 'prácticas', gender: 'f' });
    expect(screen.getByText('Tu práctica fue cancelada')).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText('Plural'), 'prácticas libres');
    await fireEvent.press(screen.getByRole('radio', { name: 'El práctica' }));
    expect(latest).toEqual({ singular: 'práctica', plural: 'prácticas libres', gender: 'm' });
    // Typing more does not overwrite what the user already corrected.
    await fireEvent.changeText(screen.getByLabelText('Singular'), 'prácticas');
    expect(latest.plural).toBe('prácticas libres');
    expect(latest.gender).toBe('m');
  });

  it('shows the error and no preview for an invalid word', async () => {
    await render(withQueries(<Harness initial={TURNO} />));
    await fireEvent.press(await screen.findByRole('radio', { name: 'Otra…' }));
    await fireEvent.changeText(screen.getByLabelText('Singular'), 'clase2');
    expect(screen.getByText('Usá solo letras y espacios, hasta 20.')).toBeTruthy();
    expect(screen.queryByText('Así se va a ver')).toBeNull();
  });
});
