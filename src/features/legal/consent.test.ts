import { acceptLegalDocuments, needsLegalAcceptance, pendingLegalDocuments } from './consent';
import { LEGAL_DOCUMENTS } from './documents';

const CURRENT = {
  terms: { version: '2026-12-08' },
  privacy: { version: '2026-12-08' },
};
const NOW = new Date('2026-12-08T15:30:00-03:00');

describe('pendingLegalDocuments', () => {
  it('asks a new user to accept every document', () => {
    expect(pendingLegalDocuments([], CURRENT)).toEqual(['terms', 'privacy']);
    expect(needsLegalAcceptance([], CURRENT)).toBe(true);
  });

  it('asks nothing once the current versions are accepted', () => {
    const accepted = acceptLegalDocuments(['terms', 'privacy'], NOW, CURRENT);

    expect(pendingLegalDocuments(accepted, CURRENT)).toEqual([]);
    expect(needsLegalAcceptance(accepted, CURRENT)).toBe(false);
  });

  it('asks again only for the document whose version changed', () => {
    const accepted = acceptLegalDocuments(['terms', 'privacy'], NOW, CURRENT);
    const updated = { ...CURRENT, privacy: { version: '2027-03-01' } };

    expect(pendingLegalDocuments(accepted, updated)).toEqual(['privacy']);
  });

  it('counts the new acceptance alongside the old ones in the history', () => {
    const updated = { ...CURRENT, terms: { version: '2027-03-01' } };
    const history = [
      ...acceptLegalDocuments(['terms', 'privacy'], NOW, CURRENT),
      ...acceptLegalDocuments(['terms'], new Date('2027-03-02T10:00:00-03:00'), updated),
    ];

    expect(pendingLegalDocuments(history, updated)).toEqual([]);
  });

  it('uses the published documents by default', () => {
    const accepted = acceptLegalDocuments(['terms', 'privacy'], NOW);

    expect(needsLegalAcceptance(accepted)).toBe(false);
  });
});

describe('acceptLegalDocuments', () => {
  it('records the current version and the acceptance time of each document', () => {
    expect(acceptLegalDocuments(['terms'], NOW)).toEqual([
      { kind: 'terms', version: LEGAL_DOCUMENTS.terms.version, acceptedAt: NOW },
    ]);
  });
});
