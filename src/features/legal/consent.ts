import { LEGAL_DOCUMENT_KINDS, LEGAL_DOCUMENTS } from './documents';
import type { LegalDocument, LegalDocumentKind } from './legalDocument';

/** One recorded acceptance: which document, which wording, and when. */
export type LegalAcceptance = {
  kind: LegalDocumentKind;
  version: string;
  acceptedAt: Date;
};

type CurrentDocuments = Readonly<Record<LegalDocumentKind, Pick<LegalDocument, 'version'>>>;

/**
 * Documents the user still has to accept: never accepted, or accepted only in an older
 * version. An empty result means the user is up to date.
 */
export function pendingLegalDocuments(
  acceptances: readonly LegalAcceptance[],
  current: CurrentDocuments = LEGAL_DOCUMENTS,
): LegalDocumentKind[] {
  return LEGAL_DOCUMENT_KINDS.filter(
    (kind) =>
      !acceptances.some(
        (acceptance) => acceptance.kind === kind && acceptance.version === current[kind].version,
      ),
  );
}

export function needsLegalAcceptance(
  acceptances: readonly LegalAcceptance[],
  current: CurrentDocuments = LEGAL_DOCUMENTS,
): boolean {
  return pendingLegalDocuments(acceptances, current).length > 0;
}

/** The records to store when the user accepts the given documents at `now`. */
export function acceptLegalDocuments(
  kinds: readonly LegalDocumentKind[],
  now: Date,
  current: CurrentDocuments = LEGAL_DOCUMENTS,
): LegalAcceptance[] {
  return kinds.map((kind) => ({ kind, version: current[kind].version, acceptedAt: now }));
}
