import { Redirect } from 'expo-router';

/** Old address, kept so saved links still work: the business now lives in /profe/comercio. */
export default function LegacySettingsRedirect() {
  return <Redirect href="/profe/comercio" />;
}
