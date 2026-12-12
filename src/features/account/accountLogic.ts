/** How the person signs in, as shown in "Datos". Supabase reports `email` for the 6-digit code. */
export function signInMethodLabel(provider: string | undefined): string {
  return provider === 'google' ? 'Ingresás con Google' : 'Ingresás con un código por mail';
}
