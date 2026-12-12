import { SettingsScreen } from '@/features/settings/SettingsScreen';

/** One route for both sides: app settings belong to the person, not to a role. */
export default function SettingsRoute() {
  return <SettingsScreen />;
}
