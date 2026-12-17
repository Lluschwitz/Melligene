import { Card } from '../../../card-layout-scripts/src/components/Card.jsx';
import { mergeLayout, resolveLayout } from '../../../card-layout-scripts/src/lib/defaultLayout.js';
import { renderFieldIcons, renderTagIcon } from '../../../card-layout-scripts/src/lib/parseText.jsx';
import layoutConfig from '../../../card-layout-scripts/layout-config.json';

/** Base layout shared by every deck; Card picks the per-type variant itself */
export const layout = mergeLayout(layoutConfig);

/** Leading number of a field like "5 (Honey)" or "-2 Royal Jelly"; null when blank */
export function leadingNumber(text) {
  const m = String(text || '').trim().match(/^[-+]?\d+(\.\d+)?/);
  return m ? Number(m[0]) : null;
}

export const numericId = c => {
  const n = Number(c.id);
  return Number.isFinite(n) ? n : Infinity;
};

export const byNumber = get => (a, b) => (get(a) ?? Infinity) - (get(b) ?? Infinity);
export const byText = get => (a, b) =>
  String(get(a) || '').localeCompare(String(get(b) || ''), undefined, { numeric: true });

export const joinSearch = (...parts) => parts.join(' ').toLowerCase();

export function TagOption({ value }) {
  const icon = renderTagIcon(value, 18);
  return (
    <>
      {icon}
      <span>{value}</span>
    </>
  );
}

export const HoneyIcon = () => renderFieldIcons('(Honey)', 1);
export const RoyalJellyIcon = () => renderFieldIcons('(Royal Jelly)', 1);

/**
 * Size, theme and renderer for a deck whose cards all share one type
 * (Quest, Bounty, Final Feast, Role) and therefore one layout variant.
 */
export function singleTypeDeck(type) {
  const resolved = resolveLayout(layout, type);
  return {
    layout: resolved,
    width: resolved.canvas.width,
    height: resolved.canvas.height,
    getKey: c => c.id || c.name,
    theme: () => layout.themes?.[type],
    render: card => <Card card={card} layout={layout} />,
  };
}

export const playerCountFilter = {
  key: 'players',
  label: 'Player count',
  kind: 'chips',
  values: c => [c.playerCount],
};

export const idSort = { value: 'id', label: 'Card ID', compare: (a, b) => numericId(a) - numericId(b) };
