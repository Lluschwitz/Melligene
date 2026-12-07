import { Card } from '../../../card-layout-scripts/src/components/Card.jsx';
import { mergeLayout } from '../../../card-layout-scripts/src/lib/defaultLayout.js';
import { renderFieldIcons, renderTagIcon } from '../../../card-layout-scripts/src/lib/parseText.jsx';
import layoutConfig from '../../../card-layout-scripts/layout-config.json';

const layout = mergeLayout(layoutConfig);

const TYPE_ORDER = ['Instant', 'Passive', 'Income'];

/** Leading number of a field like "5 (Honey)" or "-2 Royal Jelly"; null when blank */
function leadingNumber(text) {
  const m = String(text || '').trim().match(/^[-+]?\d+(\.\d+)?/);
  return m ? Number(m[0]) : null;
}

const numericId = c => {
  const n = Number(c.id);
  return Number.isFinite(n) ? n : Infinity;
};

function TagOption({ value }) {
  const icon = renderTagIcon(value, 18);
  return (
    <>
      {icon}
      <span>{value}</span>
    </>
  );
}

function TypeOption({ value }) {
  return (
    <>
      <span className="type-dot" style={{ background: layout.themes?.[value]?.primary }} />
      <span>{value}</span>
    </>
  );
}

export const larvae = {
  id: 'larvae',
  layout,
  width: layout.canvas.width,
  height: layout.canvas.height,
  getKey: c => c.id || c.name,
  theme: c => layout.themes?.[c.type] || layout.themes?.Instant,
  render: card => <Card card={card} layout={layout} />,

  searchText: c =>
    [c.id, `#${c.id}`, c.name, c.effect, c.flavor, c.type, c.category, c.tag1, c.tag2, c.cost, c.requirementIcons, c.royalJelly]
      .join(' ')
      .toLowerCase(),

  filters: [
    {
      key: 'type',
      label: 'Type',
      kind: 'chips',
      values: c => [c.type],
      order: TYPE_ORDER,
      Option: TypeOption,
    },
    {
      key: 'category',
      label: 'Category',
      kind: 'chips',
      values: c => [c.category],
      Option: TagOption,
    },
    {
      key: 'tag',
      label: 'Tags',
      kind: 'chips',
      values: c => [c.tag1, c.tag2],
      Option: TagOption,
    },
    {
      key: 'cost',
      label: 'Honey cost',
      kind: 'range',
      value: c => leadingNumber(c.cost),
      Icon: () => renderFieldIcons('(Honey)', 1),
    },
    {
      key: 'req',
      label: 'Requirement',
      kind: 'select',
      options: [
        { value: 'has', label: 'Has a requirement', test: c => !!c.requirementIcons.trim() },
        { value: 'none', label: 'No requirement', test: c => !c.requirementIcons.trim() },
      ],
    },
    {
      key: 'rj',
      label: 'Royal Jelly',
      kind: 'select',
      options: [
        { value: 'gain', label: 'Gives Royal Jelly', test: c => (leadingNumber(c.royalJelly) ?? 0) > 0 },
        { value: 'lose', label: 'Costs Royal Jelly', test: c => (leadingNumber(c.royalJelly) ?? 0) < 0 },
        { value: 'any', label: 'Any Royal Jelly', test: c => !!c.royalJelly.trim() },
        { value: 'none', label: 'No Royal Jelly', test: c => !c.royalJelly.trim() },
      ],
    },
    {
      key: 'players',
      label: 'Player count',
      kind: 'chips',
      values: c => [c.playerCount],
    },
  ],

  sorts: [
    { value: 'id', label: 'Card ID', compare: (a, b) => numericId(a) - numericId(b) },
    {
      value: 'cost',
      label: 'Honey cost',
      compare: (a, b) => (leadingNumber(a.cost) ?? Infinity) - (leadingNumber(b.cost) ?? Infinity),
    },
    { value: 'name', label: 'Name', compare: (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }) },
    {
      value: 'type',
      label: 'Type',
      compare: (a, b) => TYPE_ORDER.indexOf(a.type) - TYPE_ORDER.indexOf(b.type),
    },
  ],
};
