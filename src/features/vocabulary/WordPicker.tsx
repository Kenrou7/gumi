import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { getSupabase } from '@/lib/supabase/client';
import { SegmentedControl } from '@/ui/SegmentedControl';
import { TextField } from '@/ui/TextField';

import { loadWordOptions, type WordKind } from './vocabularyApi';
import {
  WORD_MAX,
  guessGender,
  guessPlural,
  phrase,
  sameWord,
  validateWord,
  type Gender,
  type Word,
} from './vocabulary';

const OTHER = '__other__';

type Props = {
  kind: WordKind;
  label: string;
  value: Word;
  onChange: (word: Word) => void;
  /** Sample sentences (with `{word}` tags) shown under the picker, with the count to fill. */
  previews: readonly { template: string; count: number }[];
};

/**
 * Menu of common words plus "Otra…": with it, the singular is typed, the plural is proposed
 * (editable) and the gender is asked as "¿la X o el X?". Either way the result is the same
 * three fields, so nothing downstream knows where the word came from.
 */
export function WordPicker({ kind, label, value, onChange, previews }: Props) {
  const options = useQuery({
    queryKey: ['vocabulary-options', kind],
    queryFn: () => loadWordOptions(getSupabase(), kind),
    staleTime: Infinity,
  }).data;
  const [chooseOther, setChooseOther] = useState(false);
  const [pluralEdited, setPluralEdited] = useState(false);
  const [genderChosen, setGenderChosen] = useState(false);

  const known = options?.find((option) => sameWord(option, value));
  const showOther = chooseOther || (options !== undefined && !known);
  const selected = showOther ? OTHER : (known?.singular ?? OTHER);
  const error = showOther ? validateWord(value) : null;

  function pick(key: string) {
    if (key === OTHER) {
      setChooseOther(true);
      return;
    }
    const option = options?.find((candidate) => candidate.singular === key);
    if (!option) return;
    setChooseOther(false);
    onChange(option);
  }

  function typeSingular(singular: string) {
    onChange({
      singular,
      plural: pluralEdited ? value.plural : guessPlural(singular),
      gender: genderChosen ? value.gender : guessGender(singular),
    });
  }

  function chooseGender(gender: Gender) {
    setGenderChosen(true);
    onChange({ ...value, gender });
  }

  return (
    <View className="gap-3 self-stretch">
      <Text className="font-bodyStrong text-small text-ink">{label}</Text>
      <SegmentedControl
        label={label}
        options={[
          ...(options ?? []).map((option) => ({
            value: option.singular,
            label: capitalized(option.plural),
          })),
          { value: OTHER, label: 'Otra…' },
        ]}
        value={selected}
        onChange={pick}
      />
      {showOther ? (
        <View className="gap-3">
          <TextField
            label="Singular"
            hint="Ej.: práctica"
            value={value.singular}
            onChangeText={typeSingular}
            error={error ?? undefined}
            maxLength={WORD_MAX}
            autoCapitalize="none"
          />
          <TextField
            label="Plural"
            hint="Lo proponemos nosotros; corregilo si no es así."
            value={value.plural}
            onChangeText={(plural) => {
              setPluralEdited(true);
              onChange({ ...value, plural });
            }}
            maxLength={WORD_MAX}
            autoCapitalize="none"
          />
          <GenderChoice word={value} onChoose={chooseGender} />
        </View>
      ) : null}
      <Preview word={value} previews={previews} />
    </View>
  );
}

function capitalized(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function GenderChoice({ word, onChoose }: { word: Word; onChoose: (gender: Gender) => void }) {
  const article: Record<Gender, string> = { f: 'la', m: 'el' };
  const shown = word.singular.trim() === '' ? 'palabra' : word.singular.trim();
  return (
    <View className="gap-2">
      <Text className="font-bodyStrong text-small text-ink">{`¿Se dice ${article.f} ${shown} o ${article.m} ${shown}?`}</Text>
      <View accessibilityRole="radiogroup" className="flex-row flex-wrap gap-2">
        {(['f', 'm'] as const).map((gender) => {
          const checked = word.gender === gender;
          const text = `${capitalized(article[gender])} ${shown}`;
          return (
            <Pressable
              key={gender}
              accessibilityRole="radio"
              accessibilityLabel={text}
              accessibilityState={{ checked }}
              aria-checked={checked}
              onPress={() => onChoose(gender)}
              className={`min-h-touch items-center justify-center rounded-pill border-2 px-4 ${
                checked ? 'border-raspberry bg-raspberrySoft' : 'border-outline bg-surface'
              }`}
            >
              <Text className="font-bodyStrong text-small text-ink">{text}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function Preview({ word, previews }: { word: Word; previews: Props['previews'] }) {
  if (validateWord(word) !== null) return null;
  return (
    <View accessibilityLabel="Vista previa" className="gap-1 rounded-card bg-raspberrySoft p-3">
      <Text className="font-bodyStrong text-small text-ink">Así se va a ver</Text>
      {previews.map((preview) => (
        <Text key={preview.template} className="text-small text-ink">
          {phrase(preview.template, word, preview.count)}
        </Text>
      ))}
    </View>
  );
}
