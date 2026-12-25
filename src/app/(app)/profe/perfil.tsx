import { Redirect } from 'expo-router';

/** Old /profe address, kept so saved links keep working (temporary). */
export default function LegacyProfileRedirect() {
  return <Redirect href="/perfil" />;
}
