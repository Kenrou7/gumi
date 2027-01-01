/**
 * Detects statements that remove or rename something the web version already in production may
 * still use. A migration that needs one must say why with a `-- breaking-change-ok: <reason>` line.
 */
const DESTRUCTIVE = [
  /\bdrop\s+(table|column|function|view|type|policy|trigger|index|constraint)\b/i,
  /\brename\s+(to|column|constraint)\b/i,
  /\balter\s+column\s+\S+\s+(set\s+not\s+null|type)\b/i,
];

const BREAKING_OK_MARKER = /^\s*--\s*breaking-change-ok:[ \t]*\S+/im;

function stripComments(sql: string): string {
  return sql.replace(/\/\*[\s\S]*?\*\//g, '').replace(/--.*$/gm, '');
}

export function findDestructiveStatements(sql: string): string[] {
  const code = stripComments(sql);
  return DESTRUCTIVE.flatMap((pattern) => {
    const match = pattern.exec(code);
    return match ? [match[0].replace(/\s+/g, ' ').toLowerCase()] : [];
  });
}

export function isJustified(sql: string): boolean {
  return BREAKING_OK_MARKER.test(sql);
}
