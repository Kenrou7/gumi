import { RoleTabs, type RoleTab } from '@/navigation/RoleTabs';

const STUDENT_TABS: RoleTab[] = [
  { name: 'index', title: 'Clases', icon: 'calendar' },
  { name: 'turnos', title: 'Mis turnos', icon: 'ticket' },
  { name: 'explorar', title: 'Explorar', icon: 'search' },
  { name: 'perfil', title: 'Perfil', icon: 'person-circle' },
];

export default function StudentLayout() {
  return <RoleTabs tabs={STUDENT_TABS} />;
}
