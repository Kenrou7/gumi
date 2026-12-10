import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';

import { BusinessSchedule } from '@/features/publicBusiness/PublicBusinessScreen';
import { loadMyBusinessSlug } from '@/features/publicBusiness/publicApi';
import { SectionPlaceholder } from '@/features/shell/SectionPlaceholder';
import { getSupabase } from '@/lib/supabase/client';

type Found = { state: 'loading' } | { state: 'failed' } | { state: 'ready'; slug: string | null };

/** Clases tab: the schedule of the shop the student belongs to. */
export default function StudentClassesRoute() {
  const router = useRouter();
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
  const failed = found.state === 'failed';
  return (
    <SectionPlaceholder
      title="Clases"
      subtitle="Elegí un horario y reservá tu lugar."
      emptyTitle={failed ? 'No pudimos cargar tus clases' : 'Todavía no estás en ningún comercio'}
      emptyBody={
        failed
          ? 'Revisá tu conexión y volvé a entrar.'
          : 'Buscá un comercio cerca tuyo, o abrí el link o QR que te pasó tu profe.'
      }
      emptyAction={
        failed
          ? undefined
          : { label: 'Encontrá dónde entrenar', onPress: () => router.push('/alumno/explorar') }
      }
    />
  );
}
