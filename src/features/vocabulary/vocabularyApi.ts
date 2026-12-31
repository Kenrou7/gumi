import type { TypedSupabaseClient } from '@/lib/supabase/client';

import { buildVocabulary, type BusinessVocabulary } from './businessVocabulary';
import { normalizeWord, type Gender, type Word } from './vocabulary';

export type WordKind = 'bookable' | 'booker';

function throwIfError(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}

export async function loadVocabulary(
  client: TypedSupabaseClient,
  businessId: string,
): Promise<BusinessVocabulary> {
  const { data, error } = await client.rpc('get_business_vocabulary', {
    p_business_id: businessId,
  });
  throwIfError(error);
  return buildVocabulary(data ?? []);
}

/** Same, for the public page, which only knows the shop's slug. */
export async function loadVocabularyBySlug(
  client: TypedSupabaseClient,
  slug: string,
): Promise<BusinessVocabulary> {
  const { data, error } = await client.rpc('get_business_vocabulary_by_slug', { p_slug: slug });
  throwIfError(error);
  return buildVocabulary(data ?? []);
}

/** The menu's common words (they live in the database, so they grow without touching code). */
export async function loadWordOptions(
  client: TypedSupabaseClient,
  kind: WordKind,
): Promise<Word[]> {
  const { data, error } = await client
    .from('vocabulary_option')
    .select('singular, plural, gender')
    .eq('kind', kind)
    .order('position');
  throwIfError(error);
  return (data ?? []).map((row) => ({
    singular: row.singular,
    plural: row.plural,
    gender: row.gender as Gender,
  }));
}

/** The activity that uses this word in the business (created the first time). */
export async function getOrCreateActivity(
  client: TypedSupabaseClient,
  businessId: string,
  word: Word,
): Promise<string> {
  const clean = normalizeWord(word);
  const { data, error } = await client.rpc('get_or_create_activity', {
    p_business_id: businessId,
    p_singular: clean.singular,
    p_plural: clean.plural,
    p_gender: clean.gender,
  });
  throwIfError(error);
  if (!data) throw new Error('activity not created');
  return data;
}

/** The word for what is booked in the whole business: it reaches every schedule and its future sessions. */
export async function saveBookableWord(
  client: TypedSupabaseClient,
  businessId: string,
  word: Word,
): Promise<void> {
  const clean = normalizeWord(word);
  const { error } = await client.rpc('set_business_bookable_word', {
    p_business_id: businessId,
    p_singular: clean.singular,
    p_plural: clean.plural,
    p_gender: clean.gender,
  });
  throwIfError(error);
}

export async function saveBookerWord(
  client: TypedSupabaseClient,
  businessId: string,
  word: Word,
): Promise<void> {
  const clean = normalizeWord(word);
  const { error } = await client
    .from('business')
    .update({
      booker_singular: clean.singular,
      booker_plural: clean.plural,
      booker_gender: clean.gender,
    })
    .eq('id', businessId);
  throwIfError(error);
}
