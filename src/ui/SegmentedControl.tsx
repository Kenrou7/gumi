import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { useColors } from '@/design/ThemeProvider';
import { pickSegmentedLayout } from '@/ui/segmentedLayout';

type Option<T extends string> = {
  value: T;
  /** Accessible name; also the text shown unless `text` is given. */
  label: string;
  /** Shorter text to show (the row is tight on phones); `label` stays the accessible name. */
  text?: string;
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

/**
 * Pick one of a few views. Radios, so the selected state is announced; 44 px tall.
 * Side by side when they fit; one per line (radio list) when the phone is narrow or the
 * system font is large. An invisible copy of the row measures its natural width.
 */
export function SegmentedControl<T extends string>({ label, options, value, onChange }: Props<T>) {
  const colors = useColors();
  const [available, setAvailable] = useState<number | null>(null);
  const [rowWidth, setRowWidth] = useState<number | null>(null);
  const iconOnly = options.some((option) => option.icon);
  // Icon-only groups are always short: no need to measure them.
  const layout = iconOnly ? 'row' : pickSegmentedLayout(available, rowWidth);
  const shown = (option: Option<T>) => option.text ?? option.label;

  const radioProps = (option: Option<T>) => ({
    accessibilityRole: 'radio' as const,
    accessibilityLabel: option.label,
    accessibilityState: { checked: option.value === value },
    // react-native-web doesn't map `checked` to aria-checked on a radio.
    'aria-checked': option.value === value,
    onPress: () => onChange(option.value),
    ...(option.icon ? hoverTitle(option.label) : {}),
  });

  return (
    <View
      className="self-stretch overflow-hidden"
      onLayout={(event) => setAvailable(event.nativeEvent.layout.width)}
    >
      {iconOnly ? null : (
        <View
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          aria-hidden
          style={{ position: 'absolute', width: 4000, opacity: 0 }}
        >
          <View
            className="flex-row self-start p-1"
            onLayout={(event) => setRowWidth(event.nativeEvent.layout.width)}
          >
            {options.map((option) => (
              <View key={option.value} className="min-h-touch justify-center px-4">
                <Text className="font-bodyBold text-body">{shown(option)}</Text>
              </View>
            ))}
          </View>
        </View>
      )}
      {layout === 'list' ? (
        <View accessibilityRole="radiogroup" accessibilityLabel={label} className="gap-1">
          {options.map((option) => {
            const selected = option.value === value;
            return (
              <Pressable
                key={option.value}
                {...radioProps(option)}
                className={`min-h-touch flex-row items-center gap-3 rounded-button px-4 ${
                  selected ? 'bg-raspberrySoft' : ''
                }`}
              >
                <Ionicons
                  name={selected ? 'radio-button-on' : 'radio-button-off'}
                  size={22}
                  color={colors.raspberry}
                />
                <Text className="flex-1 font-bodyBold text-body text-ink">{shown(option)}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : (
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
                {...radioProps(option)}
                className={`min-h-touch min-w-touch items-center justify-center rounded-pill ${
                  option.icon ? '' : 'px-4'
                } ${selected ? 'bg-raspberry' : ''}`}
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
                    {shown(option)}
                  </Text>
                )}
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
}
