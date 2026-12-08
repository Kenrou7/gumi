import { SectionPlaceholder } from '@/features/shell/SectionPlaceholder';

export default function StudentBookingsRoute() {
  return (
    <SectionPlaceholder
      title="Mis turnos"
      subtitle="Tus reservas y listas de espera."
      emptyTitle="No tenés turnos reservados"
      emptyBody="Reservá una clase desde la pestaña Clases y aparece acá."
      flavor="mintSoft"
    />
  );
}
