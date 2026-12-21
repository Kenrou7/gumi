import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import type { EdgeInsets } from 'react-native-safe-area-context';

import { sizes, spacing } from '@/design/tokens';

import type { NavBarModel } from './AppNavBar';
import { NavButton } from './NavButton';
import { NavLogo } from './NavLogo';
import {
  BUSINESS_GROUP,
  PROFILE,
  SETTINGS,
  businessGroupLabel,
  isBusinessRoute,
  pendingBadgeText,
  pendingLabel,
} from './navModel';
import { ProfileGlyph } from './ProfileGlyph';

type Props = { model: NavBarModel; insets: EdgeInsets };

/**
 * Wide windows: the main items on top, "Mi comercio" opening in place, and the person's things
 * (Ajustes, then Perfil with their photo or initials) at the bottom.
 */
export function SideNavRail({ model, insets }: Props) {
  const { nav, selected, go, profile } = model;
  return (
    <View className="border-r border-hairline bg-surface" style={{ width: sizes.rail }}>
      {/* Outside the tablist: a link is not a tab. */}
      <View className="px-3" style={{ paddingTop: insets.top + spacing[4] }}>
        <NavLogo
          onPress={() => {
            const home = nav.main[0];
            if (home) go(home.route);
          }}
        />
      </View>
      <ScrollView
        accessibilityRole="tablist"
        contentContainerClassName="grow gap-1 px-3"
        contentContainerStyle={{
          paddingTop: spacing[2],
          paddingBottom: insets.bottom + spacing[4],
        }}
      >
        {nav.main.map((item) => (
          <NavButton
            key={item.route}
            layout="row"
            title={item.title}
            icon={item.icon}
            selected={selected === item.route}
            onPress={() => go(item.route)}
          />
        ))}
        {nav.business ? <BusinessGroup model={model} /> : null}
        <View className="grow" />
        <View className="gap-1 border-t border-hairline pt-3">
          <NavButton
            layout="row"
            title={SETTINGS.title}
            icon={SETTINGS.icon}
            selected={selected === SETTINGS.route}
            onPress={() => go(SETTINGS.route)}
          />
          <NavButton
            layout="row"
            title={PROFILE.title}
            icon={PROFILE.icon}
            leading={<ProfileGlyph profile={profile} selected={selected === PROFILE.route} />}
            selected={selected === PROFILE.route}
            onPress={() => go(PROFILE.route)}
          />
        </View>
      </ScrollView>
    </View>
  );
}

/** Stays open while one of its screens is in view, so the current item never hides. */
function BusinessGroup({ model }: { model: NavBarModel }) {
  const { nav, current, selected, pending, pendingByRoute, go } = model;
  const [open, setOpen] = useState(false);
  const inside = isBusinessRoute(current);
  const expanded = open || inside;
  return (
    <>
      <NavButton
        layout="row"
        title={BUSINESS_GROUP.title}
        label={businessGroupLabel(pending)}
        icon={BUSINESS_GROUP.icon}
        badge={pendingBadgeText(pending)}
        selected={false}
        expanded={expanded}
        onPress={() => setOpen(!expanded)}
      />
      {expanded
        ? nav.business?.map((item) => (
            <NavButton
              key={item.route}
              layout="row"
              nested
              title={item.title}
              label={pendingLabel(item.title, pendingByRoute[item.route] ?? 0)}
              icon={item.icon}
              badge={pendingBadgeText(pendingByRoute[item.route] ?? 0)}
              selected={selected === item.route}
              onPress={() => go(item.route)}
            />
          ))
        : null}
    </>
  );
}
