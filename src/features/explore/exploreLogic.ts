import type { ExploreBusiness } from './exploreApi';

export type ExploreList = { items: ExploreBusiness[]; hasMore: boolean };

/** Adds a freshly loaded page; a short page means there is nothing more to load. */
export function appendPage(
  current: ExploreBusiness[],
  page: ExploreBusiness[],
  pageSize: number,
): ExploreList {
  const seen = new Set(current.map((business) => business.slug));
  const fresh = page.filter((business) => !seen.has(business.slug));
  return { items: [...current, ...fresh], hasMore: page.length >= pageSize };
}

const FLAVORS = ['raspberrySoft', 'mintSoft', 'lemonSoft', 'sunken'] as const;
export type ShopFlavor = (typeof FLAVORS)[number];

/** Each shop keeps the same gummy flavor across visits: picked from its slug, not its position. */
export function flavorFor(slug: string): ShopFlavor {
  let hash = 0;
  for (const char of slug) hash = (hash * 31 + char.charCodeAt(0)) % 1_000_003;
  return FLAVORS[hash % FLAVORS.length] ?? 'sunken';
}

/** "3 horarios esta semana", in words, so the count never depends on a color or icon. */
export function upcomingClassesLabel(count: number): string {
  if (count <= 0) return 'Sin horarios esta semana';
  return count === 1 ? '1 horario esta semana' : `${count} horarios esta semana`;
}
