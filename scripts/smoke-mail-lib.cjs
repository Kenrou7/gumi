// Pure helpers of scripts/smoke-email-change.mjs (kept apart so jest can test them).

/** Inbox alias of a Gmail address: `user@gmail.com` → `user+<tag>@gmail.com`. */
function aliasOf(inbox, tag) {
  const match = /^([^@+\s]+)@([^@\s]+)$/.exec(inbox);
  if (!match) throw new Error('TEST_INBOX_USER no es una dirección válida');
  return `${match[1]}+${tag}@${match[2]}`;
}

/** The only 6-digit code in a mail body, or null when there is none or more than one. */
function sixDigitCode(text) {
  const codes = [...new Set(text.match(/\b\d{6}\b/g) ?? [])];
  return codes.length === 1 ? codes[0] : null;
}

/** True when the body has a link: the email-change mail must carry a code, never a link. */
function hasLink(text) {
  return /https?:\/\//i.test(text);
}

/** Part number of the best text body in an IMAP body structure (text/plain first, then html). */
function textPartOf(structure) {
  const parts = [];
  const walk = (node) => {
    if (node.childNodes) node.childNodes.forEach(walk);
    else if (/^text\/(plain|html)$/.test(node.type)) parts.push(node);
  };
  walk(structure);
  const best = parts.find((part) => part.type === 'text/plain') ?? parts[0];
  return best ? (best.part ?? '1') : null;
}

module.exports = { aliasOf, sixDigitCode, hasLink, textPartOf };
