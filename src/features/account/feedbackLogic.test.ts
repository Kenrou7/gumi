import {
  FEEDBACK_MAX_LENGTH,
  buildFeedbackContext,
  contextLines,
  feedbackErrorMessage,
  validateFeedbackMessage,
} from './feedbackLogic';

const input = {
  pathname: '/perfil',
  role: 'profe',
  area: 'alumno',
  commit: '0123456789abcdef',
  device: 'Mozilla/5.0',
  width: 390.4,
};

describe('buildFeedbackContext', () => {
  it('shortens the commit and rounds the width', () => {
    expect(buildFeedbackContext(input)).toEqual({
      screen: '/perfil',
      role: 'profe',
      area: 'alumno',
      app: '0123456',
      device: 'Mozilla/5.0',
      width: 390,
    });
  });

  it('says "desarrollo" when the build has no commit', () => {
    expect(buildFeedbackContext({ ...input, commit: undefined }).app).toBe('desarrollo');
    expect(buildFeedbackContext({ ...input, commit: '  ' }).app).toBe('desarrollo');
  });

  it('caps a very long user agent', () => {
    expect(buildFeedbackContext({ ...input, device: 'x'.repeat(900) }).device).toHaveLength(300);
  });
});

describe('contextLines', () => {
  it('lists every attached field for the person to review', () => {
    const lines = contextLines(buildFeedbackContext(input));
    expect(lines).toEqual([
      'Pantalla: /perfil',
      'Rol: profe (vista de alumno)',
      'Versión de la app: 0123456',
      'Dispositivo: Mozilla/5.0',
      'Ancho de pantalla: 390 px',
    ]);
  });
});

describe('validateFeedbackMessage', () => {
  it('requires text', () => {
    expect(validateFeedbackMessage('   ')).toMatch(/Contanos/);
  });

  it('accepts up to the limit and rejects beyond it', () => {
    expect(validateFeedbackMessage('a'.repeat(FEEDBACK_MAX_LENGTH))).toBeUndefined();
    expect(validateFeedbackMessage('a'.repeat(FEEDBACK_MAX_LENGTH + 1))).toMatch(/máximo/);
  });
});

describe('feedbackErrorMessage', () => {
  it('explains the daily limit', () => {
    expect(feedbackErrorMessage(new Error('feedback_daily_limit'))).toMatch(/mañana/);
  });

  it('tells the text is kept on a generic failure', () => {
    expect(feedbackErrorMessage(new Error('Failed to fetch'))).toMatch(/sigue acá/);
  });
});
