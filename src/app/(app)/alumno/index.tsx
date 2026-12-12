import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';

import { BusinessSchedule } from '@/features/publicBusiness/PublicBusinessScreen';
import { loadMyBusinessSlug } from '@/features/publicBusiness/publicApi';
import { SectionPlaceholder } from '@/features/shell/SectionPlaceholder';
import { getSupabase } from '@/lib/supabase/client';

type Found = { state: 'loading' } | { state: 'failed' } | { state: 'ready'; slug: string | null };

/** Clases tab: the schedule of the shop the student belongs to. */
export default function StudentClassesRoute() {
  const [found, setFound] = useState<Found>({ state: 'loading' });

  useEffect(() => {
    loadMyBusinessSlug(getSupabase())
      .then((slug) => setFound({ state: 'ready', slug }))
      .catch((error: unknown) => {
        console.error('No se pudo leer tu comercio', error);
        setFound({ state: 'failed' });
      });
  }, []);

  if (found.state === 'ready' && found.slug) return <BusinessSchedule slug={found.slug} />;
  // Not in any shop yet: start from Explorar instead of an empty screen.
  if (found.state === 'ready') return <Redirect href="/explorar" />;
  const failed = found.state === 'failed';
  return (
    <SectionPlaceholder
      title="Clases"
      subtitle="Elegí un horario y reservá tu lugar."
      emptyTitle={failed ? 'No pudimos cargar tus clases' : 'Cargando tus clases'}
      emptyBody={failed ? 'Revisá tu conexión y volvé a entrar.' : 'Un momento…'}
    />
  );
}
