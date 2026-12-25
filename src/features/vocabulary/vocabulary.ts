/**
 * Vocabulary of a business: the word for what is booked (clase, sesión, turno…) and the word for
 * who books (alumnos, clientes, pacientes…). Each is stored as singular + plural + gender, so the
 * code never cares whether it came from the menu or from free text.
 */
export type Gender = 'f' | 'm';
export type Word = { singular: string; plural: string; gender: Gender };

export const WORD_MAX = 20;
const WORD_PATTERN = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+( [A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+)*$/;

/** Neutral words for screens that mix businesses or services. */
export const NEUTRAL_BOOKING: Word = { singular: 'reserva', plural: 'reservas', gender: 'f' };
/** Defaults for a business that has not chosen: the least configuration for the owner. */
export const DEFAULT_BOOKABLE: Word = { singular: 'turno', plural: 'turnos', gender: 'm' };
export const DEFAULT_BOOKER: Word = { singular: 'cliente', plural: 'clientes', gender: 'm' };

/** Same rule as the database check (`is_valid_vocab_word`): letters and spaces, up to 20. */
export function isValidWord(word: string): boolean {
  return word.length >= 1 && word.length <= WORD_MAX && WORD_PATTERN.test(word);
}

export function validateWord(word: Word): string | null {
  const singular = word.singular.trim();
  const plural = word.plural.trim();
  if (!isValidWord(singular) || !isValidWord(plural)) {
    return `Usá solo letras y espacios, hasta ${WORD_MAX}.`;
  }
  return null;
}

export function normalizeWord(word: Word): Word {
  return {
    singular: word.singular.trim().toLowerCase(),
    plural: word.plural.trim().toLowerCase(),
    gender: word.gender,
  };
}

export function sameWord(a: Word, b: Word): boolean {
  return a.singular === b.singular && a.plural === b.plural && a.gender === b.gender;
}

/** Spanish plural of a typed singular; editable by the user, so it only has to be a good guess. */
export function guessPlural(singular: string): string {
  const word = singular.trim().toLowerCase();
  if (word === '') return '';
  // Only the last word takes the plural ("clase de yoga" → "clases de yoga" is left to the user).
  const last = word.slice(word.lastIndexOf(' ') + 1);
  const head = word.slice(0, word.length - last.length);
  const plural = pluralOfOneWord(last);
  return head + plural;
}

const ACCENTS: Record<string, string> = { á: 'a', é: 'e', í: 'i', ó: 'o', ú: 'u' };

function pluralOfOneWord(word: string): string {
  if (/[aeiouáéó]$/.test(word)) return `${word}s`;
  if (word.endsWith('z')) return `${word.slice(0, -1)}ces`;
  // "sesión" → "sesiones": the accent is dropped because the new syllable carries the stress.
  if (/[áéíóú]n$|[áéíóú]s$/.test(word)) {
    const stressed = word.search(/[áéíóú]/);
    const plain =
      word.slice(0, stressed) + (ACCENTS[word[stressed] ?? ''] ?? '') + word.slice(stressed + 1);
    return `${plain}es`;
  }
  if (word.endsWith('s')) return word;
  return `${word}es`;
}

/** A first guess for the "¿la X o el X?" question; the user always confirms it. */
export function guessGender(singular: string): Gender {
  const last = singular.trim().toLowerCase().split(' ').pop() ?? '';
  return /(a|ión|dad|tud|umbre)$/.test(last) ? 'f' : 'm';
}

export function wordFor(word: Word, count: number): string {
  return count === 1 ? word.singular : word.plural;
}

export function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * Fills a text with the word and its agreement:
 *  - `{word}` / `{Word}`: the word (capitalised if the tag is) in singular or plural by `count`;
 *  - `{a/o}`: feminine / masculine ending, plural ("as/os") when `count` is not 1. The first
 *    option is always feminine. Works for endings ("cancelad{a/o}") and short words ("{la/el}").
 *  - `{n}`: the count.
 * One place for the grammar, so screens never branch on a particular word.
 */
export function phrase(template: string, word: Word, count = 1): string {
  return template.replace(/\{([^{}]+)\}/g, (_match, tag: string) => {
    if (tag === 'n') return String(count);
    if (tag === 'word') return wordFor(word, count);
    if (tag === 'Word') return capitalize(wordFor(word, count));
    const [feminine, masculine] = tag.split('/');
    if (feminine === undefined || masculine === undefined) return `{${tag}}`;
    const chosen = word.gender === 'f' ? feminine : masculine;
    return count === 1 ? chosen : `${chosen}s`;
  });
}
