/**
 * Small text helpers shared by the editor card (Card.jsx) and the export renderer
 * (public/export-render.html keeps a copy of these — update both together).
 */

const BARE_NUMBER = /^[-+\u2212]?\d+(\.\d+)?$/;

/** "8" -> "8 (Royal Jelly)" so a bare number gets its icon; anything else is untouched */
export function withIcon(text, icon) {
  const t = String(text ?? '').trim();
  if (!t || !icon || !BARE_NUMBER.test(t)) return t;
  // thin space: keeps the icon close to the number
  return `${t}\u2009${icon}`;
}

/** "2" -> "+2"; values that already carry a sign (or aren't numbers) are untouched */
export function signed(text) {
  const t = String(text ?? '').trim();
  if (!t) return '';
  return /^\d/.test(t) && BARE_NUMBER.test(t) ? `+${t}` : t;
}

/** Text for a Final Feast "static" line, e.g. "+2 Royal Jelly at the end of the game" */
export function staticLine(value) {
  const v = signed(value);
  return v ? `${v} Royal Jelly at the end of the game` : '';
}
