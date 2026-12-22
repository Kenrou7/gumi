import { LegalDocumentScreen } from '@/features/legal/LegalDocumentScreen';
import { PageMeta } from '@/ui/PageMeta';

export default function TermsRoute() {
  return (
    <>
      <PageMeta path="/terminos" />
      <LegalDocumentScreen kind="terms" />
    </>
  );
}
