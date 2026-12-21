export type LegalDocumentKind = 'terms' | 'privacy';

export type LegalSection = {
  heading: string;
  paragraphs: readonly string[];
  /** Shown in a framed box: clauses the law asks to be "destacadas" (e.g. transfer abroad). */
  highlighted?: boolean;
};

/**
 * A published legal text. `version` is what a user's acceptance points to: any change to
 * the wording must bump it so everyone is asked to accept again.
 */
export type LegalDocument = {
  kind: LegalDocumentKind;
  title: string;
  /** ISO date (YYYY-MM-DD) of the wording; doubles as the version identifier. */
  version: string;
  /** Route where the full text is published. */
  path: '/terminos' | '/privacidad';
  summary: string;
  sections: readonly LegalSection[];
};

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Leftovers that must never reach a user: placeholders, drafts, unfilled `{variables}`. */
const LEFTOVERS = /\[a completar|\[a revisar|borrador|\{[A-Za-z]+\}/i;

/** "2026-12-08" → "8 de diciembre de 2026". The version is a calendar date, not an instant. */
export function formatLegalVersion(version: string): string {
  return new Intl.DateTimeFormat('es-AR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${version}T00:00:00Z`));
}

/** Fails fast on malformed documents so a broken text never reaches the screen. */
export function assertValidLegalDocument(document: LegalDocument): LegalDocument {
  const problems: string[] = [];
  if (!ISO_DATE.test(document.version) || Number.isNaN(Date.parse(document.version))) {
    problems.push(`version "${document.version}" is not an ISO date`);
  }
  if (document.title.trim() === '') problems.push('title is empty');
  if (document.sections.length === 0) problems.push('it has no sections');
  document.sections.forEach((section, index) => {
    if (section.heading.trim() === '') problems.push(`section ${index + 1} has no heading`);
    if (section.paragraphs.length === 0 || section.paragraphs.some((p) => p.trim() === '')) {
      problems.push(`section ${index + 1} has empty paragraphs`);
    }
  });
  const lines = [
    document.title,
    document.summary,
    ...document.sections.flatMap((section) => [section.heading, ...section.paragraphs]),
  ];
  if (lines.some((line) => LEFTOVERS.test(line))) {
    problems.push('it has placeholder or draft text');
  }
  if (problems.length > 0) {
    throw new Error(`Invalid legal document "${document.kind}": ${problems.join('; ')}`);
  }
  return document;
}
