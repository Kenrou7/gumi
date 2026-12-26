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

/** Catalog tags the business doesn't have yet, to offer as one-tap suggestions. */
export function suggestionsFor(
  catalog: readonly string[],
  current: readonly string[],
  limit = 8,
): string[] {
  return catalog.filter((name) => !current.includes(name)).slice(0, limit);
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
