import { LEGAL_DOCUMENT_KINDS, LEGAL_DOCUMENTS } from './documents';
import { assertValidLegalDocument, formatLegalVersion, type LegalDocument } from './legalDocument';

const VALID: LegalDocument = {
  kind: 'terms',
  title: 'Términos',
  version: '2026-12-08',
  status: 'draft',
  path: '/terminos',
  summary: 'Resumen.',
  sections: [{ heading: 'Uno', paragraphs: ['Texto.'] }],
};

describe('formatLegalVersion', () => {
  it('reads as a Spanish calendar date', () => {
    expect(formatLegalVersion('2026-12-08')).toBe('8 de diciembre de 2026');
  });

  it('does not shift the day across time zones', () => {
    expect(formatLegalVersion('2027-01-01')).toBe('1 de enero de 2027');
  });
});

describe('assertValidLegalDocument', () => {
  it('accepts a well-formed document', () => {
    expect(assertValidLegalDocument(VALID)).toBe(VALID);
  });

  it.each([
    ['a version that is not a date', { version: 'v1' }],
    ['an impossible date', { version: '2026-13-40' }],
    ['an empty title', { title: ' ' }],
    ['no sections', { sections: [] }],
    ['a section without heading', { sections: [{ heading: '', paragraphs: ['x'] }] }],
    ['an empty paragraph', { sections: [{ heading: 'Uno', paragraphs: [''] }] }],
  ])('rejects %s', (_case, override) => {
    expect(() => assertValidLegalDocument({ ...VALID, ...override })).toThrow(/terms/);
  });
});

describe('published documents', () => {
  it.each(LEGAL_DOCUMENT_KINDS)('%s is published under its own kind', (kind) => {
    expect(LEGAL_DOCUMENTS[kind].kind).toBe(kind);
  });

  it('are flagged as drafts until a lawyer reviews them', () => {
    expect(LEGAL_DOCUMENT_KINDS.map((kind) => LEGAL_DOCUMENTS[kind].status)).toEqual([
      'draft',
      'draft',
    ]);
  });

  it('include the access-right notice required by Ley 25.326', () => {
    const privacy = LEGAL_DOCUMENTS.privacy.sections.flatMap((section) => section.paragraphs);

    expect(privacy.some((p) => p.includes('artículo 14, inciso 3 de la Ley Nº 25.326'))).toBe(true);
    expect(privacy.some((p) => p.includes('Agencia de Acceso a la Información Pública'))).toBe(
      true,
    );
  });
});
