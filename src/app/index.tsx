import { HomeScreen } from '@/features/home/HomeScreen';
import { PageMeta } from '@/ui/PageMeta';

export default function HomeRoute() {
  return (
    <>
      <PageMeta path="/" />
      <HomeScreen />
    </>
  );
}
