import { ExploreScreen } from '@/features/explore/ExploreScreen';
import { PublicNavBar } from '@/features/shell/PublicNavBar';

/** `/explorar`: every listed shop. Open to everyone, signed in or not. */
export default function PublicExploreRoute() {
  return <ExploreScreen top={<PublicNavBar page="explore" />} />;
}
