import { ExploreScreen } from '@/features/explore/ExploreScreen';
import { PublicNavBar } from '@/features/shell/PublicNavBar';

/** `/explorar`: every listed shop. Open to everyone; signed in, it's the Explorar tab. */
export default function ExploreRoute() {
  return <ExploreScreen top={<PublicNavBar />} />;
}
