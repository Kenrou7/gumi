/** Same limits as the `business_tag` table: the database is the one that enforces them. */
export const MAX_TAGS = 10;
export const MAX_TAG_LENGTH = 30;

/** Lowercase, trimmed, single spaces: the shape the database stores. Accents are kept. */
export function normalizeTag(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().toLowerCase();
}

/** Why a tag can't be added (Spanish, for the field), or null when it can. */
export function tagProblem(raw: string, current: readonly string[]): string | null {
  const name = normalizeTag(raw);
  if (name === '') return 'Escribí una etiqueta.';
  if (name.length > MAX_TAG_LENGTH) return `Máximo ${MAX_TAG_LENGTH} letras.`;
  if (current.includes(name)) return 'Ya tenés esa etiqueta.';
  if (current.length >= MAX_TAGS) return `Podés tener hasta ${MAX_TAGS} etiquetas.`;
  return null;
}

/** Letters typed before suggestions start to appear. */
export const MIN_SUGGEST_CHARS = 3;
export const MAX_SUGGESTIONS = 5;

export type TagSuggestion = {
  name: string;
  /** Positions in `name` of the letters that matched, to highlight them. */
  matched: number[];
};

/** One letter without its accent or case, so "alf" finds "alfarería". Always one character. */
function fold(char: string): string {
  return char.normalize('NFD').charAt(0).toLowerCase();
}

function foldAll(text: string): string[] {
  return [...text].map(fold);
}

/** Where the run `needle` starts inside `haystack` (both folded), or -1. */
function indexOfRun(haystack: string[], needle: string[]): number {
  return haystack.join('').indexOf(needle.join(''));
}

/** Positions of the letters of `needle`, in order, inside `haystack`; null if they don't all fit. */
function scatteredMatch(haystack: string[], needle: string[]): number[] | null {
  const found: number[] = [];
  let from = 0;
  for (const letter of needle) {
    const at = haystack.indexOf(letter, from);
    if (at === -1) return null;
    found.push(at);
    from = at + 1;
  }
  return found;
}

function range(start: number, length: number): number[] {
  return Array.from({ length }, (_, index) => start + index);
}

/**
 * Catalog tags for what the owner is typing. Nothing until 3 letters; then, alphabetically within
 * each group: tags that start with it, tags that contain it, tags that have its letters in order.
 * Tags the shop already has are left out; at most 5.
 */
export function suggestTags(
  catalog: readonly string[],
  current: readonly string[],
  query: string,
  limit = MAX_SUGGESTIONS,
): TagSuggestion[] {
  const needle = foldAll(normalizeTag(query));
  if (needle.length < MIN_SUGGEST_CHARS) return [];
  const ranked: { name: string; group: number; matched: number[] }[] = [];
  for (const name of catalog) {
    if (current.includes(name)) continue;
    const letters = foldAll(name);
    const at = indexOfRun(letters, needle);
    if (at >= 0) {
      ranked.push({ name, group: at === 0 ? 0 : 1, matched: range(at, needle.length) });
      continue;
    }
    const matched = scatteredMatch(letters, needle);
    if (matched) ranked.push({ name, group: 2, matched });
  }
  return ranked
    .sort((a, b) => a.group - b.group || a.name.localeCompare(b.name, 'es'))
    .slice(0, limit)
    .map(({ name, matched }) => ({ name, matched }));
}

/** Keeps only the shops that have the tag; an empty tag keeps them all. */
export function filterByTag<T extends { tags: readonly string[] }>(items: T[], tag: string): T[] {
  return tag === '' ? items : items.filter((item) => item.tags.includes(tag));
}

/** Every tag used by the given shops, most common first, then alphabetical. */
export function tagsInUse(items: readonly { tags: readonly string[] }[]): string[] {
  const counts = new Map<string, number>();
  for (const item of items) {
    for (const tag of item.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort(([a, countA], [b, countB]) => countB - countA || a.localeCompare(b, 'es'))
    .map(([tag]) => tag);
}

/** The tag a link asks for (`?etiqueta=…`): normalized like stored tags; '' when missing or blank. */
export function tagFromParam(raw: string | string[] | undefined): string {
  const first = Array.isArray(raw) ? raw[0] : raw;
  return normalizeTag(first ?? '');
}

/** Link to Explorar already filtered by the tag, so it can be shared and Back works. */
export function exploreTagHref(tag: string): string {
  return `/explorar?etiqueta=${encodeURIComponent(tag)}`;
}

/** The tag as shown to people: first letter in capitals ("alfarería" → "Alfarería"). */
export function tagDisplayName(tag: string): string {
  return tag.charAt(0).toLocaleUpperCase('es') + tag.slice(1);
}
