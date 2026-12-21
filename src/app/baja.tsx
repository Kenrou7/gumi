import { PublicDeletionScreen } from '@/features/account/PublicDeletionScreen';
import { PageMeta } from '@/ui/PageMeta';

export default function DeletionRoute() {
  return (
    <>
      <PageMeta path="/baja" />
      <PublicDeletionScreen kind="baja" />
    </>
  );
}
