import { Redirect } from 'expo-router';

/** Old /profe address, kept so saved links keep working (temporary). */
export default function LegacyClientsRedirect() {
  return <Redirect href="/comercio/clientes" />;
}
