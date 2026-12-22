import { LegalDocumentScreen } from '@/features/legal/LegalDocumentScreen';
import { PageMeta } from '@/ui/PageMeta';

export default function PrivacyRoute() {
  return (
    <>
      <PageMeta path="/privacidad" />
      <LegalDocumentScreen kind="privacy" />
    </>
  );
}
