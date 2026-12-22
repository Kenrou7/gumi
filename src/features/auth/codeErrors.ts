/** Friendly text for a failed code request or check (sign-in and the public Botón de baja). */
export function codeErrorMessage(error: unknown, fallback: string): string {
  const message = error instanceof Error ? error.message : '';
  if (/expired|invalid/i.test(message))
    return 'El código no es correcto o ya venció. Pedí uno nuevo.';
  if (/rate|seconds|too many/i.test(message))
    return 'Esperá un momento antes de pedir otro código.';
  return fallback;
}
