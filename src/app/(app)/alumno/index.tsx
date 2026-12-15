import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';

import { loadMyBusinesses } from '@/features/myBusinesses/myBusinessesApi';
import type { MyBusiness } from '@/features/myBusinesses/myBusinessesLogic';
import { BusinessSchedule } from '@/features/publicBusiness/PublicBusinessScreen';
import { SectionPlaceholder } from '@/features/shell/SectionPlaceholder';
import { getSupabase } from '@/lib/supabase/client';
import { SegmentedControl } from '@/ui/SegmentedControl';

type Found =
  { state: 'loading' } | { state: 'failed' } | { state: 'ready'; businesses: MyBusiness[] };

/** Clases tab: the schedule of a shop the student belongs to (a picker when there are several). */
export default function StudentClassesRoute() {
  const [found, setFound] = useState<Found>({ state: 'loading' });
  const [chosen, setChosen] = useState<string | null>(null);

  useEffect(() => {
    loadMyBusinesses(getSupabase())
      .then((businesses) => setFound({ state: 'ready', businesses }))
      .catch((error: unknown) => {
        console.error('No se pudieron leer tus comercios', error);
        setFound({ state: 'failed' });
      });
  }, []);

  if (found.state === 'ready') {
    const { businesses } = found;
    // Not in any shop yet: start from Explorar instead of an empty screen.
    const current = businesses.find((b) => b.slug === chosen) ?? businesses[0];
    if (!current) return <Redirect href="/explorar" />;
    return (
      <BusinessSchedule
        key={current.slug}
        slug={current.slug}
        top={
          businesses.length > 1 ? (
            <SegmentedControl
              label="Comercio"
              options={businesses.map((b) => ({ value: b.slug, label: b.name }))}
              value={current.slug}
              onChange={setChosen}
            />
          ) : undefined
        }
      />
    );
  }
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
