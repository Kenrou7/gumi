import { Redirect } from 'expo-router';

/** Old /profe address, kept so saved links keep working (temporary). */
export default function LegacyRequestsRedirect() {
  return <Redirect href="/comercio/solicitudes" />;
}
