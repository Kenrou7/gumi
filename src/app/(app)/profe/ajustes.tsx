import { Redirect } from 'expo-router';

/** Old address, kept so saved links still work: Ajustes is now the single route /ajustes. */
export default function LegacySettingsRedirect() {
  return <Redirect href="/ajustes" />;
}
