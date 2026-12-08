import { SectionPlaceholder } from '@/features/shell/SectionPlaceholder';

export default function StudentClassesRoute() {
  return (
    <SectionPlaceholder
      title="Clases"
      subtitle="Elegí un horario y reservá tu lugar."
      emptyTitle="Todavía no hay clases publicadas"
      emptyBody="Cuando tu profe cargue los horarios, los vas a ver acá."
    />
  );
}
