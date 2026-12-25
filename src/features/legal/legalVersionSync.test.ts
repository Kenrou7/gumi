import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';

import { LEGAL_DOCUMENT_KINDS, LEGAL_DOCUMENTS } from './documents';

const MIGRATIONS = join(__dirname, '../../../supabase/migrations');

/**
 * The database refuses bookings from someone who hasn't accepted the current texts, so it has to
 * know the current versions: a version bump in the app needs a migration that updates
 * `legal_current_version`. The latest migration that sets a kind wins.
 */
function versionInDatabase(kind: string): string | undefined {
  const pattern = new RegExp(`'${kind}'\\s*,\\s*'(\\d{4}-\\d{2}-\\d{2})'`);
  let found: string | undefined;
  for (const file of readdirSync(MIGRATIONS).sort()) {
    const sql = readFileSync(join(MIGRATIONS, file), 'utf8');
    if (!sql.includes('legal_current_version')) continue;
    const match = pattern.exec(sql);
    if (match) found = match[1];
  }
  return found;
}

describe('legal_current_version', () => {
  it.each(LEGAL_DOCUMENT_KINDS)('matches the published version of %s', (kind) => {
    expect(versionInDatabase(kind)).toBe(LEGAL_DOCUMENTS[kind].version);
  });
});
