import { SignOutButton } from '@/features/auth/SignOutButton';
import { SectionPlaceholder } from '@/features/shell/SectionPlaceholder';

export default function StudentProfileRoute() {
  return (
    <SectionPlaceholder
      title="Perfil"
      subtitle="Tus datos y tus créditos."
      emptyTitle="Tu perfil está en camino"
      emptyBody="Pronto vas a poder ver tus créditos y editar tus datos desde acá."
      flavor="raspberrySoft"
      action={<SignOutButton />}
    />
  );
}
