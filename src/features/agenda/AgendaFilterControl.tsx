import Ionicons from '@expo/vector-icons/Ionicons';
import { type ComponentRef, useEffect, useRef, useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import { useColors, useTheme } from '@/design/ThemeProvider';

import { AGENDA_FILTER_OPTIONS, type AgendaFilter } from './agendaLogic';
import { type Anchor, menuPosition } from './filterMenuLogic';

// react-native-web forwards `title` to the DOM, which gives the hover description on web.
const hoverTitle = (title: string) => ({ title }) as object;
// "listbox" is missing from React Native's Role type, but react-native-web renders it as is.
const listboxRole = { role: 'listbox' } as object;
// react-native-web forwards autoFocus to the DOM: the open menu starts on the current option.
const autoFocus = { autoFocus: true } as object;
const LABEL = 'Qué reservas ver';

/**
 * "Todas ▾" dropdown (Todas / Doy / Tomo); only rendered when the account has both kinds of classes.
 * The options float right under the button (a transparent Modal, so nothing clips or pushes them):
 * a tap outside, Escape and the Android back button close it, and choosing an option too.
 */
export function AgendaFilterControl({
  value,
  onChange,
}: {
  value: AgendaFilter;
  onChange: (filter: AgendaFilter) => void;
}) {
  const colors = useColors();
  const { style: themeStyle } = useTheme();
  const window = useWindowDimensions();
  const button = useRef<ComponentRef<typeof Pressable>>(null);
  const [anchor, setAnchor] = useState<Anchor | null>(null);
  const current = AGENDA_FILTER_OPTIONS.find((option) => option.value === value);
  const close = () => setAnchor(null);
  const isOpen = anchor !== null;

  // react-native-web's Modal ignores Escape (onRequestClose is the Android back button only).
  useEffect(() => {
    if (!isOpen || Platform.OS !== 'web') return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setAnchor(null);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  const open = () =>
    button.current?.measureInWindow((x, y, width, height) => setAnchor({ x, y, width, height }));

  return (
    <>
      <Pressable
        ref={button}
        accessibilityRole="button"
        accessibilityLabel={`${LABEL}: ${current?.label}`}
        accessibilityState={{ expanded: anchor !== null }}
        onPress={open}
        className="min-h-touch flex-row items-center gap-1 rounded-pill bg-raspberrySoft px-4"
        {...hoverTitle(LABEL)}
      >
        <Text className="font-bodyBold text-body text-raspberry">{current?.label}</Text>
        <Ionicons name="chevron-down" size={18} color={colors.raspberry} />
      </Pressable>
      {anchor ? (
        // A Modal renders outside the root view, so it brings the color variables itself.
        <Modal transparent animationType="none" onRequestClose={close}>
          <View className="flex-1" style={themeStyle}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Cerrar"
              onPress={close}
              style={StyleSheet.absoluteFill}
            />
            <View
              accessibilityLabel={LABEL}
              className="absolute overflow-hidden rounded-card border-2 border-outline bg-surface"
              style={menuPosition(anchor, window)}
              {...listboxRole}
            >
              {AGENDA_FILTER_OPTIONS.map((option, index) => {
                const selected = option.value === value;
                const last = index === AGENDA_FILTER_OPTIONS.length - 1;
                return (
                  <Pressable
                    key={option.value}
                    role="option"
                    accessibilityLabel={option.label}
                    accessibilityState={{ selected }}
                    aria-selected={selected}
                    {...(selected ? autoFocus : {})}
                    onPress={() => {
                      onChange(option.value);
                      close();
                    }}
                    className={`min-h-touch flex-row items-center gap-3 px-4 py-2 ${selected ? 'bg-sunken' : ''} ${last ? '' : 'border-b border-hairline'}`}
                  >
                    <Ionicons
                      name="checkmark"
                      size={20}
                      color={colors.raspberry}
                      style={{ opacity: selected ? 1 : 0 }}
                      accessible={false}
                    />
                    <Text className="shrink font-bodyBold text-body text-ink">{option.label}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </Modal>
      ) : null}
    </>
  );
}
