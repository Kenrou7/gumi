import { Pressable, Text, View } from 'react-native';

type Option<T extends string> = { id: T; label: string };

type Props<T extends string> = {
  options: Option<T>[];
  value: T;
  onChange: (id: T) => void;
  /** Names the group for screen readers (e.g. "Ordenar por"). */
  label?: string;
};

/** Single-choice chips; the selected one shows in color and is announced as selected. */
export function FilterChips<T extends string>({ options, value, onChange, label }: Props<T>) {
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      className="flex-row flex-wrap gap-2"
    >
      {options.map((option) => {
        const selected = option.id === value;
        return (
          <Pressable
            key={option.id}
            accessibilityRole="radio"
            aria-checked={selected}
            accessibilityLabel={option.label}
            onPress={() => onChange(option.id)}
            className={`min-h-touch items-center justify-center rounded-pill border-2 px-4 ${
              selected ? 'border-raspberry bg-raspberry' : 'border-outline bg-surface'
            }`}
          >
            <Text className={`font-bodyStrong text-small ${selected ? 'text-white' : 'text-ink'}`}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
