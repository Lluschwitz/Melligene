import { FIELD_TOKENS, INLINE_TEXT_TOKENS, iconUrl } from './icons.js';

/** Inline icon style capped to the text line box. iconEm scales relative to 1em. */
export function inlineIconStyle(iconEm = 1) {
  const em = Math.max(0.4, Math.min(2, Number(iconEm) || 1));
  return {
    height: `${em}em`,
    width: `${em}em`,
    maxHeight: `${em}em`,
    maxWidth: `${em}em`,
    verticalAlign: '-0.12em',
    display: 'inline-block',
    objectFit: 'contain',
    margin: '0 0.05em',
  };
}

/** Punctuation that must not start a wrapped line */
const NO_LINE_START = new Set([
  '.',
  ',',
  ';',
  ':',
  '!',
  '?',
  '…',
  '%',
  ')',
  ']',
  '}',
  "'",
  '"',
  '’',
  '”',
  '»',
]);

function takeLeadingNoLineStart(str) {
  let i = 0;
  while (i < str.length && NO_LINE_START.has(str[i])) i += 1;
  return i ? str.slice(0, i) : '';
}

/**
 * Keep closing punctuation with the prior word/icon so wraps never leave
 * "." / "," / ")" etc. alone at the start of a line.
 */
export function prepareWrapText(text) {
  let out = '';
  const s = String(text);
  for (let i = 0; i < s.length; i += 1) {
    const ch = s[i];
    const prev = out.length ? out[out.length - 1] : '';
    if (ch === ' ' && i + 1 < s.length && NO_LINE_START.has(s[i + 1])) {
      out += '\u00A0';
      continue;
    }
    if (NO_LINE_START.has(ch) && prev && prev !== ' ' && prev !== '\u00A0' && prev !== '\u2060') {
      out += `\u2060${ch}`;
      continue;
    }
    out += ch;
  }
  return out;
}

function splitByTokens(text, tokens) {
  const sorted = [...tokens].sort((a, b) => b.token.length - a.token.length);
  const pattern = sorted.map(t => t.token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  if (!pattern) return [{ type: 'text', value: String(text) }];
  const re = new RegExp(`(${pattern})`, 'g');
  const lookup = Object.fromEntries(sorted.map(t => [t.token, t.file]));
  return String(text)
    .split(re)
    .filter(part => part !== '')
    .map(part => {
      const file = lookup[part];
      return file ? { type: 'icon', value: part, file } : { type: 'text', value: part };
    });
}

function renderParts(parts, iconEm, keyPrefix) {
  const style = inlineIconStyle(iconEm);
  const list = parts.map(p => ({ ...p }));
  const nodes = [];
  let i = 0;
  while (i < list.length) {
    const part = list[i];
    if (part.type === 'icon') {
      let trail = '';
      const next = list[i + 1];
      if (next?.type === 'text') {
        trail = takeLeadingNoLineStart(next.value);
        if (trail) next.value = next.value.slice(trail.length);
      }
      nodes.push(
        <span
          key={`${keyPrefix}-${i}`}
          className="wrap-glue"
          style={{ whiteSpace: 'nowrap' }}
        >
          <img
            src={iconUrl(part.file)}
            alt={part.value}
            className="inline-icon"
            style={style}
            draggable={false}
          />
          {trail || null}
        </span>
      );
      i += 1;
      continue;
    }
    if (part.value) {
      nodes.push(
        <span key={`${keyPrefix}-${i}`}>{prepareWrapText(part.value)}</span>
      );
    }
    i += 1;
  }
  return nodes;
}

/**
 * Effect / body text: parenthesized tokens AND bare keywords
 * (Beekeeper, Royal Jelly, Swarm, Quest, Final Feast, etc.).
 */
export function renderEffect(text, iconEm = 1) {
  if (!text) return null;
  return renderParts(splitByTokens(text, INLINE_TEXT_TOKENS), iconEm, 'e');
}

/**
 * Replace field keywords/tokens with icons (req / cost / royal jelly).
 * Keeps MIN / MAX / numbers / played as plain text. Longer tokens first.
 */
export function renderFieldIcons(text, iconEm = 1) {
  if (!text) return null;
  return renderParts(splitByTokens(text, FIELD_TOKENS), iconEm, 'f');
}

/** Return an <img> for a whole tag string, or null if no match */
export function renderTagIcon(tag, sizePx) {
  if (!tag) return null;
  const trimmed = String(tag).trim();
  const sorted = [...FIELD_TOKENS].sort((a, b) => b.token.length - a.token.length);
  const style = sizePx
    ? { width: sizePx, height: sizePx, objectFit: 'contain', display: 'block' }
    : undefined;
  for (const { token, file } of sorted) {
    if (trimmed === token || trimmed.toLowerCase() === token.toLowerCase()) {
      return (
        <img
          src={iconUrl(file)}
          alt={trimmed}
          className="tag-icon"
          style={style}
          draggable={false}
        />
      );
    }
  }
  for (const { token, file } of sorted) {
    if (trimmed.includes(token)) {
      return (
        <img
          src={iconUrl(file)}
          alt={trimmed}
          className="tag-icon"
          style={style}
          draggable={false}
        />
      );
    }
  }
  return null;
}
