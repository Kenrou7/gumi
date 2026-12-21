import { LEGAL_DOCUMENT_KINDS, LEGAL_DOCUMENTS } from './documents';
import { assertValidLegalDocument, formatLegalVersion, type LegalDocument } from './legalDocument';
import { EXAMPLE_LEGAL_ENTITY } from './legalEntity';

const VALID: LegalDocument = {
  kind: 'terms',
  title: 'Términos',
  version: '2026-12-08',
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
    ['a placeholder', { sections: [{ heading: 'Uno', paragraphs: ['Lo presta [a completar].'] }] }],
    ['a draft mark', { summary: 'Este es un borrador.' }],
    [
      'an unfilled variable',
      { sections: [{ heading: 'Uno', paragraphs: ['Mail {legalEmail}.'] }] },
    ],
  ])('rejects %s', (_case, override) => {
    expect(() => assertValidLegalDocument({ ...VALID, ...override })).toThrow(/terms/);
  });
});

describe('published documents', () => {
  it.each(LEGAL_DOCUMENT_KINDS)('%s is published under its own kind', (kind) => {
    expect(LEGAL_DOCUMENTS[kind].kind).toBe(kind);
  });

  it('carry the version of the definitive wording', () => {
    expect(LEGAL_DOCUMENT_KINDS.map((kind) => LEGAL_DOCUMENTS[kind].version)).toEqual([
      '2026-12-21',
      '2026-12-21',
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

describe('published wording', () => {
  const text = (kind: 'terms' | 'privacy') =>
    LEGAL_DOCUMENTS[kind].sections.flatMap((section) => section.paragraphs).join('\n');

  it('names the responsible and the contact from the legal entity', () => {
    for (const kind of LEGAL_DOCUMENT_KINDS) {
      expect(text(kind)).toContain(EXAMPLE_LEGAL_ENTITY.ownerName);
      expect(text(kind)).toContain(EXAMPLE_LEGAL_ENTITY.email);
    }
  });

  it('terms: no repentance button, payments go straight to the business, no health data', () => {
    expect(text('terms')).not.toMatch(/arrepentimiento/i);
    expect(text('terms')).toMatch(/directamente al comercio/);
    expect(text('terms')).toMatch(/datos de salud/);
  });

  it.each([
    'teléfono de WhatsApp',
    'foto de perfil',
    'logo',
    'coordenadas',
    'Enviar comentarios',
    'Ubicación del dispositivo',
    'Google',
    'Geoapify',
    'Mercado Pago',
    'Supabase',
    'Cloudflare',
    'Resend',
  ])('privacy names "%s"', (item) => {
    expect(text('privacy').toLowerCase()).toContain(item.toLowerCase());
  });

  it('privacy has no emailed notices', () => {
    expect(text('privacy')).toMatch(/solo dentro de la app/);
    expect(text('privacy')).not.toMatch(/por email o notificaciones/);
  });
});
