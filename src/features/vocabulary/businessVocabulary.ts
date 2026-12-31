import { DEFAULT_BOOKER, NEUTRAL_BOOKING, type Gender, type Word } from './vocabulary';

/** A row of `get_business_vocabulary`: who books, the shop's word, or one activity's word. */
export type VocabularyRow = {
  kind: string;
  id: string;
  singular: string;
  plural: string;
  gender: string;
};

export type BusinessVocabulary = {
  /** Who books at this business ("alumnos", "clientes"…). */
  booker: Word;
  /** The word of each activity, by activity id. */
  activities: ReadonlyMap<string, Word>;
  /** What is booked, when the screen is not about one activity (packs, prices, the shop's page). */
  bookable: Word;
};

/** Before the words load (or when they fail) screens use the neutral ones. */
export const FALLBACK_VOCABULARY: BusinessVocabulary = {
  booker: DEFAULT_BOOKER,
  activities: new Map(),
  bookable: NEUTRAL_BOOKING,
};

function toWord(row: VocabularyRow): Word {
  return { singular: row.singular, plural: row.plural, gender: row.gender as Gender };
}

export function buildVocabulary(rows: readonly VocabularyRow[]): BusinessVocabulary {
  const bookerRow = rows.find((row) => row.kind === 'booker');
  const activities = new Map<string, Word>();
  for (const row of rows) {
    if (row.kind === 'activity') activities.set(row.id, toWord(row));
  }
  const bookableRow = rows.find((row) => row.kind === 'bookable');
  return {
    booker: bookerRow ? toWord(bookerRow) : DEFAULT_BOOKER,
    activities,
    bookable: bookableRow ? toWord(bookableRow) : NEUTRAL_BOOKING,
  };
}

/** The word of one activity; the shop-wide one when the activity is unknown. */
export function activityWord(vocabulary: BusinessVocabulary, activityId: string | null): Word {
  return (activityId ? vocabulary.activities.get(activityId) : undefined) ?? vocabulary.bookable;
}
