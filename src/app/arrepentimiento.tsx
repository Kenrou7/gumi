import { PublicDeletionScreen } from '@/features/account/PublicDeletionScreen';
import { PageMeta } from '@/ui/PageMeta';

export default function WithdrawalRoute() {
  return (
    <>
      <PageMeta path="/arrepentimiento" />
      <PublicDeletionScreen kind="arrepentimiento" />
    </>
  );
}
