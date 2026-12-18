import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps, ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

import { useColors } from '@/design/ThemeProvider';
import { spacing } from '@/design/tokens';

type IconName = ComponentProps<typeof Ionicons>['name'];

export const NAV_ICON_SIZE = 22;
/** Five items share ~72 px each at 360 px: 12 px keeps "Mi comercio" on one line. */
const COLUMN_LABEL = { fontSize: 12, lineHeight: 16 };

type Props = {
  title: string;
  /** Accessible name when it says more than the title (e.g. the pending count). */
  label?: string;
  icon: IconName;
  /** Replaces the icon (the avatar on Perfil). */
  leading?: ReactNode;
  selected: boolean;
  onPress: () => void;
  /** `row` on the side rail, `column` (icon over label) on the phone bar. */
  layout: 'row' | 'column';
  /** Little bubble with a number; also said through `label`. */
  badge?: string | null;
  /** For a group that opens: the chevron and `aria-expanded`. */
  expanded?: boolean;
  /** Sub-items of a group sit indented under it on the rail. */
  nested?: boolean;
};

// react-native-web forwards `title` to the DOM, which gives the hover description on web.
const hoverTitle = (title: string) => ({ title }) as object;

/** One item of the navigation bar: 44 px tall at least, marked when it's the current screen. */
export function NavButton(props: Props) {
  const { title, label, leading, selected, onPress, layout, expanded, nested = false } = props;
  const row = layout === 'row';
  return (
    <Pressable
      accessibilityRole="tab"
      // With an avatar, the name comes from the content (initials are aria-hidden): a label
      // would not match the visible initials and axe flags it (label-content-name-mismatch).
      accessibilityLabel={leading ? label : (label ?? title)}
      // `aria-*` props, not `accessibilityState`: react-native-web drops `selected` on a tab.
      aria-selected={selected}
      aria-expanded={expanded}
      onPress={onPress}
      className={
        row
          ? `min-h-touch flex-row items-center gap-3 rounded-button px-3 ${nested ? 'ml-5' : ''} ${
              selected ? 'bg-raspberrySoft' : ''
            }`
          : 'min-h-touch flex-1 items-center justify-center gap-1 px-1 py-1'
      }
      {...hoverTitle(label ?? title)}
    >
      <NavGlyph {...props} />
      <Text
        numberOfLines={row ? undefined : 1}
        style={row ? undefined : COLUMN_LABEL}
        className={`font-bodyStrong ${row ? 'flex-1 text-body' : ''} ${
          selected ? 'text-raspberryPressed' : 'text-inkSoft'
        }`}
      >
        {title}
        {props.badge ? ' ' : ''}
      </Text>
      {/* After the title in the DOM, so the visible text reads "Mi comercio 2", which matches the
          accessible name "Mi comercio, 2 pendientes" (axe label-content-name-mismatch). */}
      {props.badge ? <Bubble text={props.badge} row={row} /> : null}
      {row && expanded !== undefined ? <Chevron expanded={expanded} /> : null}
    </Pressable>
  );
}

function NavGlyph({ icon, leading, selected }: Props) {
  const colors = useColors();
  return (
    // Pure drawing: icon fonts and initials are text on web and would leak into the name.
    <View aria-hidden>
      {leading ?? (
        <Ionicons
          name={selected ? icon : (`${icon}-outline` as IconName)}
          color={selected ? colors.raspberryPressed : colors.inkSoft}
          size={NAV_ICON_SIZE}
        />
      )}
    </View>
  );
}

/**
 * Raspberry pill on the icon's top-right corner (the icon is centered over the label in a
 * column, and 12 px from the start in a row). Decorative: the count is in the accessible name.
 */
function Bubble({ text, row }: { text: string; row: boolean }) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className="absolute items-center rounded-pill border-2 border-surface bg-raspberry px-1"
      style={[
        { minWidth: spacing[5], top: 4 },
        row ? { left: 12 + NAV_ICON_SIZE - 6 } : { left: '50%', marginLeft: NAV_ICON_SIZE / 2 - 6 },
      ]}
    >
      <Text className="font-bodyBold text-caption text-white" maxFontSizeMultiplier={1.2}>
        {text}
      </Text>
    </View>
  );
}

function Chevron({ expanded }: { expanded: boolean }) {
  const colors = useColors();
  return (
    <Ionicons
      name={expanded ? 'chevron-up' : 'chevron-down'}
      color={colors.inkSoft}
      size={18}
      accessibilityElementsHidden
      importantForAccessibility="no"
    />
  );
}
