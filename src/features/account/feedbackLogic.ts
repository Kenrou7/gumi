export type FeedbackKind = 'problem' | 'suggestion';

/** Same limit as the `feedback_message_check` constraint (2000 characters). */
export const FEEDBACK_MAX_LENGTH = 2000;

export const FEEDBACK_KIND_LABELS: Record<FeedbackKind, string> = {
  problem: 'Problema',
  suggestion: 'Sugerencia',
};

/** What the app attaches on its own, so the person doesn't have to describe where they were. */
export type FeedbackContext = {
  screen: string;
  role: string;
  area: string;
  app: string;
  device: string;
  width: number;
};

export type FeedbackContextInput = {
  pathname: string;
  role: string;
  area: string;
  commit: string | undefined;
  device: string;
  width: number;
};

/** The commit is only known in deployed builds (EXPO_PUBLIC_APP_COMMIT); locally it says "desarrollo". */
export function buildFeedbackContext(input: FeedbackContextInput): FeedbackContext {
  const commit = input.commit?.trim();
  return {
    screen: input.pathname,
    role: input.role,
    area: input.area,
    app: commit ? commit.slice(0, 7) : 'desarrollo',
    device: input.device.slice(0, 300),
    width: Math.round(input.width),
  };
}

/** The lines shown to the person under "Qué enviamos", in the order they are listed. */
export function contextLines(context: FeedbackContext): string[] {
  return [
    `Pantalla: ${context.screen}`,
    `Rol: ${context.role} (vista de ${context.area})`,
    `Versión de la app: ${context.app}`,
    `Dispositivo: ${context.device}`,
    `Ancho de pantalla: ${context.width} px`,
  ];
}

/** Error for the text field, or undefined when it can be sent. */
export function validateFeedbackMessage(message: string): string | undefined {
  const length = message.trim().length;
  if (length === 0) return 'Contanos qué pasó o qué te gustaría.';
  if (length > FEEDBACK_MAX_LENGTH)
    return `Es demasiado largo: el máximo es ${FEEDBACK_MAX_LENGTH} caracteres.`;
  return undefined;
}

/** Friendly text for a failed send; the daily limit comes from the database trigger. */
export function feedbackErrorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : '';
  if (/feedback_daily_limit/.test(message))
    return 'Ya nos mandaste varios mensajes hoy. Probá de nuevo mañana.';
  return 'No pudimos enviarlo. Tu texto sigue acá: probá de nuevo.';
}
