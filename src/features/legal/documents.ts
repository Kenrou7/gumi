import { buildPrivacy } from './content/privacy';
import { buildTerms } from './content/terms';
import {
  assertValidLegalDocument,
  type LegalDocument,
  type LegalDocumentKind,
} from './legalDocument';
import { legalEntityFromEnv } from './legalEntity';

const ENTITY = legalEntityFromEnv();

/** Current published version of every legal document, validated when the module loads. */
export const LEGAL_DOCUMENTS: Readonly<Record<LegalDocumentKind, LegalDocument>> = {
  terms: assertValidLegalDocument(buildTerms(ENTITY)),
  privacy: assertValidLegalDocument(buildPrivacy(ENTITY)),
};

export const LEGAL_DOCUMENT_KINDS: readonly LegalDocumentKind[] = ['terms', 'privacy'];

export function legalDocument(kind: LegalDocumentKind): LegalDocument {
  return LEGAL_DOCUMENTS[kind];
}
