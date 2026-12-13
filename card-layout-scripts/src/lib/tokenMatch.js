/**
 * Builds one regex that finds icon phrases in text.
 *
 * Every token matches both bare ("Honey") and wrapped in a complete pair of
 * parentheses ("(Honey)"). A lone "(" or ")" is never part of a match, so
 * "(Honey" / "Honey)" leave their parenthesis as plain text.
 *
 * - Longer phrases win over shorter ones ("Bee Tag" before "Bee").
 * - Tokens flagged `ci: true` match case-insensitively and are tried first.
 * - A plural "s" is accepted on every phrase; bare matches must end at a word
 *   boundary so "Honey" does not match inside "Honeycomb".
 */

const escapeRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function caseInsensitiveSource(phrase) {
  return phrase
    .split(/\s+/)
    .map(word =>
      [...word]
        .map(ch => (/[a-z]/i.test(ch) ? `[${ch.toLowerCase()}${ch.toUpperCase()}]` : escapeRe(ch)))
        .join('')
    )
    .join('\\s+');
}

const stripParens = token => token.replace(/^\((.*)\)$/, '$1');

const cache = new WeakMap();

export function buildTokenMatcher(tokens) {
  if (cache.has(tokens)) return cache.get(tokens);

  // One entry per base phrase (parentheses stripped); first listed file wins.
  const entries = new Map();
  for (const t of tokens) {
    const base = stripParens(t.token);
    if (!entries.has(base)) entries.set(base, { base, file: t.file, ci: !!t.ci });
  }
  const list = [...entries.values()].map(e => {
    const body = e.ci ? `${caseInsensitiveSource(e.base)}[sS]?` : `${escapeRe(e.base)}s?`;
    return { ...e, body };
  });
  // Case-insensitive entries first, then longest phrase first.
  list.sort((a, b) => (a.ci === b.ci ? b.base.length - a.base.length : a.ci ? -1 : 1));

  const source = list.map(e => `\\(${e.body}\\)|${e.body}(?![A-Za-z])`).join('|');
  const matchers = list.map(e => ({
    file: e.file,
    re: new RegExp(`^(?:\\(${e.body}\\)|${e.body})$`),
  }));

  const result = {
    // Callers use String.split(re): the single capture group keeps the matched text.
    re: source ? new RegExp(`(${source})`, 'g') : null,
    /** Icon filename for a piece of text that matched `re`, else undefined */
    fileFor: part => matchers.find(m => m.re.test(part))?.file,
  };
  cache.set(tokens, result);
  return result;
}
