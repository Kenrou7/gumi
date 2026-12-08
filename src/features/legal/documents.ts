import { PRIVACY } from './content/privacy';
import { TERMS } from './content/terms';
import {
  assertValidLegalDocument,
  type LegalDocument,
  type LegalDocumentKind,
} from './legalDocument';

/** Current published version of every legal document, validated when the module loads. */
export const LEGAL_DOCUMENTS: Readonly<Record<LegalDocumentKind, LegalDocument>> = {
  terms: assertValidLegalDocument(TERMS),
  privacy: assertValidLegalDocument(PRIVACY),
};

export const LEGAL_DOCUMENT_KINDS: readonly LegalDocumentKind[] = ['terms', 'privacy'];

export function legalDocument(kind: LegalDocumentKind): LegalDocument {
  return LEGAL_DOCUMENTS[kind];
}
