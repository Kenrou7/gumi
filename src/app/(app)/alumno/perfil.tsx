import { Redirect } from 'expo-router';

/** Old address, kept so saved links still work: Perfil is now the single route /perfil. */
export default function LegacyStudentProfileRedirect() {
  return <Redirect href="/perfil" />;
}
