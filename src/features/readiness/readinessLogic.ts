/** What a shop needs before its students can see and book classes ("Para abrir reservas"). */
export type ReadinessFacts = { hasClasses: boolean; hasPrice: boolean; hasPayment: boolean };

export type StepId = 'classes' | 'price' | 'payment';

export type ReadinessStep = {
  id: StepId;
  title: string;
  done: boolean;
  /** Where the teacher sets it up. */
  href: '/profe' | '/profe/comercio';
  /** The link text that leads there. */
  action: string;
};

export function readinessSteps(facts: ReadinessFacts): ReadinessStep[] {
  return [
    {
      id: 'classes',
      title: 'Clases en la agenda',
      done: facts.hasClasses,
      href: '/profe',
      action: 'Cargar horarios',
    },
    {
      id: 'price',
      title: 'Al menos un precio (clase suelta o pack)',
      done: facts.hasPrice,
      href: '/profe/comercio',
      action: 'Cargar precios',
    },
    {
      id: 'payment',
      title: 'Datos de cobro (alias o CBU)',
      done: facts.hasPayment,
      href: '/profe/comercio',
      action: 'Cargar datos de cobro',
    },
  ];
}

export function missingSteps(facts: ReadinessFacts): ReadinessStep[] {
  return readinessSteps(facts).filter((step) => !step.done);
}

const MISSING_NAME: Record<StepId, string> = {
  classes: 'clases en la agenda',
  price: 'al menos un precio',
  payment: 'los datos de cobro',
};

/** "cargar al menos un precio y los datos de cobro", joined like a sentence. */
export function missingSentence(facts: ReadinessFacts): string {
  const names = missingSteps(facts).map((step) => MISSING_NAME[step.id]);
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
