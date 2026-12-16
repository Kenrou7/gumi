import { useEffect, useState } from 'react';
import { Keyboard, Platform, View } from 'react-native';
import type { EdgeInsets } from 'react-native-safe-area-context';

import type { NavBarModel } from './AppNavBar';
import { BusinessSheet } from './BusinessSheet';
import { NavButton } from './NavButton';
import {
  BUSINESS_GROUP,
  PROFILE,
  businessGroupLabel,
  isBusinessRoute,
  pendingBadgeText,
} from './navModel';
import { ProfileGlyph } from './ProfileGlyph';

type Props = { model: NavBarModel; insets: EdgeInsets };

/** Phones: at most five items; "Mi comercio" opens a sheet with its screens. */
export function BottomNavBar({ model, insets }: Props) {
  const { nav, current, selected, pending, pendingByRoute, profile, go } = model;
  const [sheetOpen, setSheetOpen] = useState(false);
  if (useKeyboardShownOnAndroid()) return null;

  return (
    <View
      accessibilityRole="tablist"
      className="flex-row border-t border-hairline bg-surface pt-1"
      style={{ paddingBottom: insets.bottom }}
    >
      {nav.main.map((item) => (
        <NavButton
          key={item.route}
          layout="column"
          title={item.title}
          icon={item.icon}
          selected={selected === item.route}
          onPress={() => go(item.route)}
        />
      ))}
      {nav.business ? (
        <NavButton
          layout="column"
          title={BUSINESS_GROUP.shortTitle}
          label={businessGroupLabel(pending)}
          icon={BUSINESS_GROUP.icon}
          badge={pendingBadgeText(pending)}
          selected={isBusinessRoute(current)}
          expanded={sheetOpen}
          onPress={() => setSheetOpen(true)}
        />
      ) : null}
      <NavButton
        layout="column"
        title={PROFILE.title}
        icon={PROFILE.icon}
        leading={<ProfileGlyph profile={profile} selected={selected === PROFILE.route} />}
        selected={selected === PROFILE.route}
        onPress={() => go(PROFILE.route)}
      />
      {sheetOpen && nav.business ? (
        <BusinessSheet
          items={nav.business}
          selected={selected}
          pendingByRoute={pendingByRoute}
          onSelect={(route) => {
            setSheetOpen(false);
            go(route);
          }}
          onClose={() => setSheetOpen(false)}
        />
      ) : null}
    </View>
  );
}

/** On Android the bar would ride up over the field being typed in: hide it meanwhile. */
function useKeyboardShownOnAndroid(): boolean {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const show = Keyboard.addListener('keyboardDidShow', () => setShown(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setShown(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return shown;
}
