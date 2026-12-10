import { SignOutButton } from '@/features/auth/SignOutButton';
import { SectionPlaceholder } from '@/features/shell/SectionPlaceholder';

export default function TeacherSettingsRoute() {
  return (
    <SectionPlaceholder
      title="Ajustes"
      subtitle="Tu comercio, tus planes y tus reglas."
      emptyTitle="Los ajustes llegan pronto"
      emptyBody="Desde acá vas a configurar horarios, packs de créditos y cancelaciones."
      flavor="raspberrySoft"
      action={<SignOutButton />}
    />
  );
}
