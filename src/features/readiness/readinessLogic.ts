import { NEUTRAL_BOOKING, capitalize, phrase, type Word } from '@/features/vocabulary/vocabulary';

/** What a shop needs before its students can see and book classes ("Para abrir reservas"). */
export type ReadinessFacts = { hasClasses: boolean; hasPrice: boolean; hasPayment: boolean };

export type StepId = 'classes' | 'price' | 'payment';

/** Query param that tells the destination screen which form to open on arrival. */
export const SETUP_PARAM = 'abrir';

/** Value of SETUP_PARAM for each step ("?abrir=horario" opens the new-class form). */
export type SetupTarget = 'horario' | 'precio' | 'cobro';

export type ReadinessStep = {
  id: StepId;
  title: string;
  done: boolean;
  /** Where the teacher sets it up, with the form already open. */
  href: `/comercio?abrir=${SetupTarget}` | `/comercio/datos?abrir=${SetupTarget}`;
  /** The link text that leads there. */
  action: string;
  /** Where the link goes, for screen readers and the mouse tooltip. */
  destination: string;
};

export function readinessSteps(facts: ReadinessFacts, word: Word): ReadinessStep[] {
  return [
    {
      id: 'classes',
      title: `${capitalize(word.plural)} en la agenda`,
      done: facts.hasClasses,
      href: '/comercio?abrir=horario',
      action: 'Cargar horarios',
      destination: `Abre el formulario para crear ${phrase('{una/un} {word}', word)}`,
    },
    {
      id: 'price',
      title: phrase('Al menos un precio ({word} {suelta/suelto} o pack)', word),
      done: facts.hasPrice,
      href: '/comercio/datos?abrir=precio',
      action: 'Cargar precios',
      destination: phrase('Lleva a Precios, al precio por {word} {suelta/suelto}', word),
    },
    {
      id: 'payment',
      title: 'Datos de cobro (alias o CBU)',
      done: facts.hasPayment,
      href: '/comercio/datos?abrir=cobro',
      action: 'Cargar datos de cobro',
      destination: 'Lleva a Cómo te pagan, al alias o CBU',
    },
  ];
}

// Only which steps are missing, never their wording, so no word is needed.
export function missingSteps(facts: ReadinessFacts): ReadinessStep[] {
  return readinessSteps(facts, NEUTRAL_BOOKING).filter((step) => !step.done);
}

/** The form a screen opens from its "?abrir=" param; undefined for anything else. */
export function setupTarget(value: string | string[] | undefined): SetupTarget | undefined {
  const first = Array.isArray(value) ? value[0] : value;
  return first === 'horario' || first === 'precio' || first === 'cobro' ? first : undefined;
}

const missingName = (word: Word): Record<StepId, string> => ({
  classes: `${word.plural} en la agenda`,
  price: 'al menos un precio',
  payment: 'los datos de cobro',
});

/** "cargar al menos un precio y los datos de cobro", joined like a sentence. */
export function missingSentence(facts: ReadinessFacts, word: Word): string {
  const names = missingSteps(facts).map((step) => missingName(word)[step.id]);
  if (names.length === 0) return '';
  if (names.length === 1) return `cargar ${names[0]}`;
  return `cargar ${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}`;
}

/**
 * The hint under a form: only when the form's own step is the last thing missing, because then
 * filling it in is what opens the reservations.
 */
export function lastMissingIs(facts: ReadinessFacts | undefined, id: StepId): boolean {
  if (!facts) return false;
  const missing = missingSteps(facts);
  return missing.length === 1 && missing[0]?.id === id;
}
