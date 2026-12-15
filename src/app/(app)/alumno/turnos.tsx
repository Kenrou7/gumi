import { Redirect } from 'expo-router';

/** Old "Mis turnos": saved links, .ics files and mails now land on the Agenda. */
export default function StudentBookingsRedirect() {
  return <Redirect href="/" />;
}
