import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';

import { findDestructiveStatements, isJustified } from './breakingMigrations';

const MIGRATIONS = join(__dirname, '../../../supabase/migrations');
/** Migrations up to this one predate the rule and are not checked. */
const LAST_EXEMPT = '20270215120000';

describe('findDestructiveStatements', () => {
  it('flags drops and renames', () => {
    expect(findDestructiveStatements('alter table t drop column a;')).toEqual(['drop column']);
    expect(findDestructiveStatements('ALTER TABLE t RENAME COLUMN a TO b;')).toEqual([
      'rename column',
    ]);
    expect(findDestructiveStatements('drop function f(int);')).toEqual(['drop function']);
  });

  it('flags tightening a column', () => {
    expect(findDestructiveStatements('alter table t alter column a set not null;')).toHaveLength(1);
  });

  it('ignores additive changes and comments', () => {
    const sql =
      '-- drop column a later\nalter table t add column a int;\ncreate or replace function f() returns int as $$ select 1 $$ language sql;';
    expect(findDestructiveStatements(sql)).toEqual([]);
  });
});

describe('isJustified', () => {
  it('needs the marker with a reason', () => {
    expect(isJustified('-- breaking-change-ok: security fix\ndrop function f();')).toBe(true);
    expect(isJustified('-- breaking-change-ok:\ndrop function f();')).toBe(false);
    expect(isJustified('drop function f();')).toBe(false);
  });
});

describe('new migrations keep working with the web version in production', () => {
  const files = readdirSync(MIGRATIONS)
    .filter((file) => file.endsWith('.sql') && file.slice(0, 14) > LAST_EXEMPT)
    .sort();

  it('has no unjustified destructive statement', () => {
    const offenders = files.filter((file) => {
      const sql = readFileSync(join(MIGRATIONS, file), 'utf8');
      return findDestructiveStatements(sql).length > 0 && !isJustified(sql);
    });
    expect(offenders).toEqual([]);
  });
});
