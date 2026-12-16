import { NotificationsScreen } from '@/features/notifications/NotificationsScreen';

/** One route for both sides: the bell's notices belong to the account, not to a role. */
export default function NotificationsRoute() {
  return <NotificationsScreen />;
}
