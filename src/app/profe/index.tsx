import { SectionPlaceholder } from '@/features/shell/SectionPlaceholder';

export default function TeacherAgendaRoute() {
  return (
    <SectionPlaceholder
      title="Agenda"
      subtitle="Tus clases de la semana."
      emptyTitle="Tu agenda está vacía"
      emptyBody="Cargá tus horarios y tus alumnos van a poder reservar."
    />
  );
}
