import { Redirect } from 'expo-router';

/** Old /profe address, kept so saved links keep working (temporary). */
export default function LegacyBusinessDataRedirect() {
  return <Redirect href="/comercio/datos" />;
}
