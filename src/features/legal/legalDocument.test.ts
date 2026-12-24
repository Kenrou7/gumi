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

  it('carry the same, latest version (everyone accepts again once)', () => {
    expect(LEGAL_DOCUMENT_KINDS.map((kind) => LEGAL_DOCUMENTS[kind].version)).toEqual([
      '2026-12-23',
      '2026-12-23',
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

  it('privacy has no emailed notices and push only if the person turns it on', () => {
    expect(text('privacy')).toMatch(/Los únicos emails que enviamos son los de tu cuenta/);
    expect(text('privacy')).toMatch(/si activás las notificaciones en la app del celular/);
    expect(text('privacy')).not.toMatch(/por email o notificaciones/);
  });

  it.each(['Sentry', 'PostHog', 'Expo', 'Firebase Cloud Messaging', 'Apple', 'dirección IP'])(
    'privacy names "%s"',
    (item) => {
      expect(text('privacy')).toContain(item);
    },
  );

  it('privacy never claims the destination countries are "adequate"', () => {
    expect(text('privacy')).not.toMatch(/adecuad/i);
  });

  it('privacy highlights a generic transfer abroad, consented by accepting the policy', () => {
    const transfer = LEGAL_DOCUMENTS.privacy.sections.find((section) => section.highlighted);
    const body = transfer?.paragraphs.join('\n') ?? '';

    expect(transfer?.heading).toBe('Transferencia internacional');
    expect(body).toMatch(/fuera de la Argentina/);
    expect(body).toMatch(/siguiendo nuestras instrucciones/);
    expect(body).toMatch(/Al aceptar esta política, consentís esa transferencia/);
  });

  it('privacy does not detail a country per provider', () => {
    for (const country of ['Brasil', 'Estados Unidos', 'Unión Europea']) {
      expect(text('privacy')).not.toContain(country);
    }
  });

  it('privacy says which data are mandatory and which optional', () => {
    expect(text('privacy')).toMatch(/obligatorios tu nombre y tu email/);
    expect(text('privacy')).toMatch(/foto de perfil son opcionales/);
  });

  it.each(['terms', 'privacy'] as const)('%s: only for adults, no parental consent', (kind) => {
    expect(text(kind)).toMatch(/solo para mayores de 18 años/);
    expect(text(kind)).not.toMatch(/autorización de tu madre/);
  });

  it('terms: no blanket exclusion of indirect damages (Ley 24.240 art. 37)', () => {
    expect(text('terms')).not.toMatch(/daños indirectos/);
    expect(text('terms')).toMatch(/Nada de estos términos limita los derechos/);
  });

  it('terms: suspension with notice and review, rejection of changes and unused credits', () => {
    expect(text('terms')).toMatch(/podés pedirnos que lo revisemos/);
    expect(text('terms')).toMatch(/descargar tus datos o eliminar tu cuenta sin costo/);
    expect(text('terms')).toMatch(/no se aplican hacia atrás/);
    expect(text('terms')).toMatch(/se pierden los créditos que no usaste/);
    expect(text('terms')).toMatch(/artículo 25/);
    expect(text('terms')).toMatch(/dirigido a personas y comercios de la Argentina/);
  });
});
