import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, Text, View } from 'react-native';

import { useColors } from '@/design/ThemeProvider';

type Option<T extends string> = {
  value: T;
  label: string;
  /** When set, the option shows only this icon; `label` stays as its accessible name and hover text. */
  icon?: keyof typeof Ionicons.glyphMap;
};

type Props<T extends string> = {
  /** Names the group for screen readers ("Cómo ver las clases"). */
  label: string;
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
};

// react-native-web forwards `title` to the DOM, which gives the hover description on web.
const hoverTitle = (title: string) => ({ title }) as object;

/** Pick one of a few views. Radios, so the selected state is announced; 44 px tall. */
export function SegmentedControl<T extends string>({ label, options, value, onChange }: Props<T>) {
  const colors = useColors();
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      className="flex-row self-start rounded-pill bg-raspberrySoft p-1"
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityLabel={option.label}
            accessibilityState={{ checked: selected }}
            // react-native-web doesn't map `checked` to aria-checked on a radio.
            aria-checked={selected}
            onPress={() => onChange(option.value)}
            className={`min-h-touch min-w-touch items-center justify-center rounded-pill ${
              option.icon ? '' : 'px-4'
            } ${selected ? 'bg-raspberry' : ''}`}
            {...(option.icon ? hoverTitle(option.label) : {})}
          >
            {option.icon ? (
              <Ionicons
                name={option.icon}
                size={22}
                color={selected ? colors.white : colors.raspberry}
              />
            ) : (
              <Text
                className={`font-bodyBold text-body ${selected ? 'text-white' : 'text-raspberry'}`}
              >
                {option.label}
              </Text>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}
