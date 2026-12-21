import { Fragment } from 'react';

import { TextLink } from '@/ui/TextLink';

import { ConsentCheckbox } from './ConsentCheckbox';
import { LEGAL_DOCUMENT_KINDS, legalDocument } from './documents';
import type { LegalDocumentKind } from './legalDocument';

type LegalConsentProps = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Documents to accept: all of them at sign-up, only the updated ones afterwards. */
  kinds?: readonly LegalDocumentKind[];
  /** Re-acceptance after a document changed reads "la nueva versión de…". */
  isUpdate?: boolean;
  error?: string;
};

/** Mandatory acceptance of the legal texts, with links to read each one first. */
export function LegalConsent({
  checked,
  onChange,
  kinds = LEGAL_DOCUMENT_KINDS,
  isUpdate = false,
  error,
}: LegalConsentProps) {
  const documents = kinds.map(legalDocument);
  const titles = documents.map((document) => document.title).join(' y ');
  const lead = isUpdate ? 'Leí y acepto la nueva versión de: ' : 'Leí y acepto: ';

  return (
    <ConsentCheckbox
      checked={checked}
      onChange={onChange}
      accessibilityLabel={`${lead}${titles}`}
      error={error}
    >
      {lead}
      {documents.map((document, index) => (
        <Fragment key={document.kind}>
          {index > 0 ? ' y ' : null}
          <TextLink label={document.title} href={document.path} />
        </Fragment>
      ))}
      .
    </ConsentCheckbox>
  );
}
