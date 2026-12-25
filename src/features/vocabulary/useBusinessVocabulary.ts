import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import { useUserId } from '@/features/auth/AuthProvider';
import { getSupabase } from '@/lib/supabase/client';

import { FALLBACK_VOCABULARY, type BusinessVocabulary } from './businessVocabulary';
import { loadVocabulary, loadVocabularyBySlug } from './vocabularyApi';

// Every vocabulary key starts with this prefix, so one call invalidates them all.
const vocabularyPrefix = (userId: string | null) =>
  ['account', userId ?? 'anonymous', 'vocabulary'] as const;

function useVocabularyQuery(
  scope: string | null | undefined,
  key: string,
  load: (scope: string) => Promise<BusinessVocabulary>,
): BusinessVocabulary {
  const userId = useUserId();
  const query = useQuery({
    queryKey: [...vocabularyPrefix(userId), key, scope ?? ''],
    queryFn: () => load(scope ?? ''),
    enabled: Boolean(scope),
    staleTime: 30_000,
  });
  if (query.isError) console.error('No se pudieron leer las palabras del comercio', query.error);
  return query.data ?? FALLBACK_VOCABULARY;
}

/**
 * The words of a business ("clases"/"alumnos", "turnos"/"clientes"…). While they load, or if
 * they fail, the neutral ones show; a failure is logged, never silent.
 */
export function useBusinessVocabulary(businessId: string | null | undefined): BusinessVocabulary {
  return useVocabularyQuery(businessId, 'id', (id) => loadVocabulary(getSupabase(), id));
}

/** The same words for a screen that only knows the slug (the public page). */
export function useBusinessVocabularyBySlug(slug: string | null | undefined): BusinessVocabulary {
  return useVocabularyQuery(slug, 'slug', (value) => loadVocabularyBySlug(getSupabase(), value));
}

/** Call after changing a word: every screen showing it re-reads. */
export function useInvalidateVocabulary(): () => Promise<void> {
  const queryClient = useQueryClient();
  const userId = useUserId();
  return useCallback(
    () => queryClient.invalidateQueries({ queryKey: vocabularyPrefix(userId) }),
    [queryClient, userId],
  );
}
