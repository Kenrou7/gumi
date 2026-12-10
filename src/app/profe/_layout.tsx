import { RoleTabs, type RoleTab } from '@/navigation/RoleTabs';

const TEACHER_TABS: RoleTab[] = [
  { name: 'index', title: 'Agenda', icon: 'calendar' },
  { name: 'solicitudes', title: 'Solicitudes', icon: 'mail' },
  { name: 'alumnos', title: 'Alumnos', icon: 'people' },
  { name: 'ajustes', title: 'Ajustes', icon: 'settings' },
];

export default function TeacherLayout() {
  return <RoleTabs tabs={TEACHER_TABS} />;
}
