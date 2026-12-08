/** Shared drop-shadow defaults for text elements */
export const DEFAULT_DROP_SHADOW = {
  enabled: false,
  color: '#000000',
  opacity: 0.35,
  angle: 135, // degrees: 0 = right, 90 = down
  distance: 2,
  blur: 0,
};

function ds(overrides = {}) {
  return { ...DEFAULT_DROP_SHADOW, ...overrides };
}

/** Back → front. Hex frame is behind everything by default. */
export const DEFAULT_LAYER_ORDER = [
  'hexagon',
  'effect',
  'flavor',
  'requirement',
  'cost',
  'name',
  'royalJelly',
  'pennant1',
  'pennant2',
  'typeBadge',
  'playerCount',
  'cardId',
];

export const DEFAULT_PATTERN = {
  size: 12, // full plus arm span in px
  spacing: 28, // distance between plus centers
  thickness: 1.4, // bar width of each plus
  mode: 'brick', // 'grid' | 'brick' | 'checkerboard'
};

export const DEFAULT_LAYOUT = {
  iconsDir: '../',
  canvas: { width: 750, height: 1050, borderRadius: 28, borderWidth: 8 },
  pattern: { ...DEFAULT_PATTERN },
  themes: {
    Instant: { primary: '#FFD666', background: '#FFF5D6', patternOpacity: 0.18, badgeVariant: 'instant' },
    Passive: { primary: '#7AA7F7', background: '#DCE8FC', patternOpacity: 0.18, badgeVariant: 'passive' },
    Income: { primary: '#E66A6A', background: '#F9DADA', patternOpacity: 0.18, badgeVariant: 'income' },

    // Draft themes for other card tabs (normalized in sheetData.js)
    Quest: { primary: '#F59E0B', background: '#FFF3D6', patternOpacity: 0.18, badgeVariant: 'quest' },
    Role: { primary: '#2F855A', background: '#DFF7EA', patternOpacity: 0.18, badgeVariant: 'role' },
    Bounty: { primary: '#DC2626', background: '#FDE1E1', patternOpacity: 0.18, badgeVariant: 'bounty' },
    'Final Feast': {
      primary: '#7C3AED',
      background: '#EFE7FF',
      patternOpacity: 0.18,
      badgeVariant: 'finalFeast',
    },
    Action: { primary: '#0891B2', background: '#D9F6FB', patternOpacity: 0.18, badgeVariant: 'action' },
  },
  layerOrder: [...DEFAULT_LAYER_ORDER],

  // Individually transformable elements
  requirement: {
    x: 0,
    y: 0,
    width: 160,
    height: 44,
    rotation: 0,
    fitWidth: true,
    fitText: false,
    alignX: 'center',
    alignY: 'middle',
    padding: 10,
    fontSize: 22,
    fontWeight: 700,
    borderWidth: 4,
    iconEm: 1,
    dropShadow: ds(),
  },
  cost: {
    x: 0,
    y: 44,
    width: 120,
    height: 44,
    rotation: 0,
    fitWidth: true,
    fitText: false,
    alignX: 'center',
    alignY: 'middle',
    padding: 10,
    fontSize: 22,
    fontWeight: 700,
    borderWidth: 4,
    iconEm: 1,
    dropShadow: ds(),
  },
  name: {
    x: 0,
    y: 12,
    width: 420,
    height: 52,
    rotation: 0,
    fitWidth: true,
    fitText: false,
    alignX: 'center',
    alignY: 'middle',
    fontSize: 28,
    fontWeight: 700,
    paddingX: 28,
    paddingY: 10,
    borderWidth: 5,
    iconEm: 1,
    dropShadow: ds(),
  },
  royalJelly: {
    x: 0,
    y: 508, // ~halfway down a 1050-tall card
    width: 140,
    height: 34,
    rotation: 0,
    fitWidth: true,
    fitText: false,
    alignX: 'center',
    alignY: 'middle',
    fontSize: 18,
    fontWeight: 700,
    paddingX: 16,
    paddingY: 6,
    borderWidth: 3,
    iconEm: 1,
    dropShadow: ds(),
  },
  pennant1: {
    x: 616,
    y: 0,
    width: 64,
    height: 110,
    rotation: 0,
    borderWidth: 4,
    iconSize: 36,
    iconOffsetX: 0,
    iconOffsetY: 0,
    iconAlignX: 'center',
    iconAlignY: 'middle',
  },
  pennant2: {
    x: 686,
    y: 0,
    width: 64,
    height: 110,
    rotation: 0,
    borderWidth: 4,
    iconSize: 36,
    iconOffsetX: 0,
    iconOffsetY: 0,
    iconAlignX: 'center',
    iconAlignY: 'middle',
  },
  hexagon: {
    x: 0,
    y: 70,
    width: 620,
    height: 700,
    rotation: 90, // CSS degrees (90 = flat-top appearance from pointy-top clip)
    borderWidth: 8,
  },
  typeBadge: {
    x: 0,
    y: 715, // absolute canvas Y (not anchored to hex)
    width: 110,
    height: 110,
    size: 110,
    rotation: 0,
    borderWidth: 6,
    iconScale: 0.7,
    positionMode: 'absolute',
  },
  effect: {
    x: 0,
    y: 790,
    width: 640,
    height: 140,
    rotation: 0,
    fitWidth: false,
    fitText: false,
    alignX: 'center',
    alignY: 'middle',
    fontSize: 20,
    lineHeight: 1.35,
    fontWeight: 500,
    padding: 12,
    iconEm: 1,
    dropShadow: ds(),
  },
  flavor: {
    x: 0,
    y: 980,
    width: 640,
    height: 36,
    rotation: 0,
    fitWidth: false,
    fitText: false,
    alignX: 'center',
    alignY: 'middle',
    fontSize: 14,
    lineHeight: 1.3,
    color: '#666666',
    iconEm: 1,
    dropShadow: ds(),
  },
  playerCount: {
    x: 16,
    y: 1010,
    width: 160,
    height: 28,
    rotation: 0,
    fitWidth: true,
    fitText: false,
    alignX: 'left',
    alignY: 'middle',
    fontSize: 13,
    fontWeight: 600,
    color: '#666666',
    dropShadow: ds(),
  },
  cardId: {
    x: 16, // inset from right edge
    y: 1010,
    width: 80,
    height: 28,
    rotation: 0,
    fitWidth: true,
    fitText: false,
    alignX: 'right',
    alignY: 'middle',
    fontSize: 13,
    fontWeight: 600,
    color: '#666666',
    dropShadow: ds(),
  },
  playerCountBadge: { enabled: false, size: 42 },
};

/** Resolve z-index from layerOrder (1-based). Selected elements bump above. */
export function layerZIndex(layout, id, selected = false) {
  const order = layout?.layerOrder?.length ? layout.layerOrder : DEFAULT_LAYER_ORDER;
  const idx = order.indexOf(id);
  const base = idx >= 0 ? idx + 1 : 1;
  return selected ? 1000 + base : base;
}

export function alignFlex(alignX = 'center', alignY = 'middle') {
  const justify =
    alignX === 'left' ? 'flex-start' : alignX === 'right' ? 'flex-end' : 'center';
  const align =
    alignY === 'top' ? 'flex-start' : alignY === 'bottom' ? 'flex-end' : 'center';
  return { justifyContent: justify, alignItems: align };
}

/** Element ids that are centered horizontally (x is offset from center) */
export const CENTERED_ELEMENTS = new Set(['name', 'hexagon', 'typeBadge', 'effect', 'flavor']);

/** Elements flush to the card's left edge (x locked at 0) */
export const LEFT_EDGE_ELEMENTS = new Set(['requirement', 'cost', 'royalJelly']);

/** Elements that support resize handles */
export const RESIZABLE_ELEMENTS = new Set([
  'requirement',
  'cost',
  'name',
  'royalJelly',
  'pennant1',
  'pennant2',
  'hexagon',
  'typeBadge',
  'effect',
  'flavor',
  'playerCount',
  'cardId',
]);

/** Corner elements whose x is inset from the right edge */
export const RIGHT_ANCHORED_ELEMENTS = new Set(['cardId']);

/** Build CSS text-shadow from dropShadow settings */
export function cssTextShadow(dropShadow) {
  if (!dropShadow?.enabled) return 'none';
  const angle = Number(dropShadow.angle) || 0;
  const dist = Number(dropShadow.distance) || 0;
  const blur = Number(dropShadow.blur) || 0;
  const opacity = Math.max(0, Math.min(1, Number(dropShadow.opacity) ?? 0.35));
  const rad = (angle * Math.PI) / 180;
  const ox = Math.cos(rad) * dist;
  const oy = Math.sin(rad) * dist;
  const color = hexToRgba(dropShadow.color || '#000000', opacity);
  return `${ox.toFixed(2)}px ${oy.toFixed(2)}px ${blur}px ${color}`;
}

function hexToRgba(hex, alpha) {
  let h = String(hex || '#000000').replace('#', '');
  if (h.length === 3) h = h.split('').map(c => c + c).join('');
  const n = parseInt(h, 16);
  if (Number.isNaN(n)) return `rgba(0,0,0,${alpha})`;
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r},${g},${b},${alpha})`;
}

/** Flat-top (90°) vs pointy-top (0°) hex clip-path — uses nearest 90° bucket of rotation */
export function hexClipPath(rotation = 90) {
  const r = ((Number(rotation) % 180) + 180) % 180;
  if (r >= 45 && r < 135) {
    return 'polygon(25% 0%, 75% 0%, 100% 50%, 75% 100%, 25% 100%, 0% 50%)';
  }
  return 'polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)';
}

/** Migrate legacy layout keys into the new per-element schema */
function migrateLegacy(saved) {
  if (!saved || typeof saved !== 'object') return saved;
  const out = { ...saved };

  if (saved.topLeft && !saved.requirement) {
    const tl = saved.topLeft;
    out.requirement = {
      ...DEFAULT_LAYOUT.requirement,
      x: tl.x ?? 0,
      y: tl.y ?? 0,
      padding: tl.padding,
      fontSize: tl.fontSize,
      fontWeight: tl.fontWeight,
      borderWidth: tl.borderWidth,
      dropShadow: typeof tl.dropShadow === 'object' ? { ...DEFAULT_DROP_SHADOW, ...tl.dropShadow } : ds({ enabled: !!tl.dropShadow }),
    };
    out.cost = {
      ...DEFAULT_LAYOUT.cost,
      x: tl.x ?? 0,
      y: (tl.y ?? 0) + 44,
      padding: tl.padding,
      fontSize: tl.fontSize,
      fontWeight: tl.fontWeight,
      borderWidth: tl.borderWidth,
      dropShadow: typeof tl.dropShadow === 'object' ? { ...DEFAULT_DROP_SHADOW, ...tl.dropShadow } : ds({ enabled: !!tl.dropShadow }),
    };
  }

  if (saved.topCenter && !saved.name) {
    const tc = saved.topCenter;
    out.name = {
      ...DEFAULT_LAYOUT.name,
      x: tc.x ?? 0,
      y: tc.y ?? 12,
      width: tc.nameMaxWidth ?? 420,
      fontSize: tc.nameFontSize,
      fontWeight: tc.nameFontWeight,
      paddingX: tc.namePaddingX,
      paddingY: tc.namePaddingY,
      borderWidth: tc.nameBorderWidth,
      dropShadow:
        typeof tc.nameDropShadow === 'object'
          ? { ...DEFAULT_DROP_SHADOW, ...tc.nameDropShadow }
          : ds({ enabled: !!tc.nameDropShadow }),
    };
    out.royalJelly = {
      ...DEFAULT_LAYOUT.royalJelly,
      x: tc.x ?? 0,
      y: (tc.y ?? 12) + 46,
      fontSize: tc.rjFontSize,
      paddingX: tc.rjPaddingX,
      paddingY: tc.rjPaddingY,
      borderWidth: tc.rjBorderWidth,
      dropShadow:
        typeof tc.rjDropShadow === 'object'
          ? { ...DEFAULT_DROP_SHADOW, ...tc.rjDropShadow }
          : ds({ enabled: !!tc.rjDropShadow }),
    };
  }

  if (saved.topRight && !saved.pennant1) {
    const tr = saved.topRight;
    const gap = tr.gap ?? 6;
    const w = tr.pennantWidth ?? 64;
    const h = tr.pennantHeight ?? 110;
    // Old used `right: x` (flipped). Convert to left-based coords.
    const rightEdge = DEFAULT_LAYOUT.canvas.width;
    out.pennant2 = {
      ...DEFAULT_LAYOUT.pennant2,
      x: rightEdge - w - (tr.x ?? 0),
      y: tr.y ?? 0,
      width: w,
      height: h,
      borderWidth: tr.borderWidth,
      iconSize: tr.iconSize,
    };
    out.pennant1 = {
      ...DEFAULT_LAYOUT.pennant1,
      x: rightEdge - w * 2 - gap - (tr.x ?? 0),
      y: tr.y ?? 0,
      width: w,
      height: h,
      borderWidth: tr.borderWidth,
      iconSize: tr.iconSize,
    };
  }

  // Normalize boolean dropShadow → object
  for (const key of ['requirement', 'cost', 'name', 'royalJelly', 'effect', 'flavor', 'playerCount', 'cardId']) {
    const el = out[key];
    if (!el) continue;
    if (typeof el.dropShadow === 'boolean') {
      out[key] = { ...el, dropShadow: ds({ enabled: el.dropShadow }) };
    } else if (el.dropShadow && typeof el.dropShadow === 'object') {
      out[key] = { ...el, dropShadow: { ...DEFAULT_DROP_SHADOW, ...el.dropShadow } };
    }
  }

  // Pattern defaults
  if (!out.pattern || typeof out.pattern !== 'object') {
    out.pattern = { ...DEFAULT_PATTERN };
  } else {
    out.pattern = { ...DEFAULT_PATTERN, ...out.pattern };
  }

  // Royal jelly used to hang under the name; move old top placements to mid-left
  if (out.royalJelly && typeof out.royalJelly.y === 'number' && out.royalJelly.y < 200) {
    out.royalJelly = {
      ...out.royalJelly,
      x: 0,
      y: DEFAULT_LAYOUT.royalJelly.y,
    };
  }

  // typeBadge: ensure width/height from size
  if (out.typeBadge && out.typeBadge.size && !out.typeBadge.width) {
    out.typeBadge = {
      ...out.typeBadge,
      width: out.typeBadge.size,
      height: out.typeBadge.size,
    };
  }

  // typeBadge used to be anchored to the hex bottom (y = offset). Convert to absolute canvas Y once.
  if (out.typeBadge && out.typeBadge.positionMode !== 'absolute') {
    const hex = out.hexagon || DEFAULT_LAYOUT.hexagon;
    const size = out.typeBadge.size || out.typeBadge.width || 110;
    const relY = Number(out.typeBadge.y) || 0;
    out.typeBadge = {
      ...out.typeBadge,
      y: Math.round((hex.y || 0) + (hex.height || 0) - size / 2 + relY),
      positionMode: 'absolute',
    };
  }

  return out;
}

/** Deep-merge saved layout onto defaults (with legacy migration) */
export function mergeLayout(saved) {
  if (!saved || typeof saved !== 'object') return structuredClone(DEFAULT_LAYOUT);
  const migrated = migrateLegacy(saved);
  const base = structuredClone(DEFAULT_LAYOUT);
  const merged = deepMerge(base, migrated);
  // Ensure layerOrder includes every known element exactly once
  const known = DEFAULT_LAYER_ORDER;
  const current = Array.isArray(merged.layerOrder) ? merged.layerOrder.filter(id => known.includes(id)) : [];
  for (const id of known) {
    if (!current.includes(id)) current.push(id);
  }
  merged.layerOrder = current;
  return merged;
}

function deepMerge(target, source) {
  for (const key of Object.keys(source)) {
    const sv = source[key];
    const tv = target[key];
    if (sv && typeof sv === 'object' && !Array.isArray(sv) && tv && typeof tv === 'object' && !Array.isArray(tv)) {
      deepMerge(tv, sv);
    } else if (sv !== undefined) {
      target[key] = sv;
    }
  }
  return target;
}

/** Human labels for inspector */
export const ELEMENT_LABELS = {
  requirement: 'Requirement',
  cost: 'Cost',
  name: 'Name',
  royalJelly: 'Royal Jelly',
  pennant1: 'Left Pennant',
  pennant2: 'Right Pennant',
  hexagon: 'Hex Frame',
  typeBadge: 'Type Badge',
  effect: 'Effect',
  flavor: 'Flavor',
  playerCount: 'Player Count',
  cardId: 'Card ID',
};

export const TEXT_ELEMENTS = new Set([
  'requirement',
  'cost',
  'name',
  'royalJelly',
  'effect',
  'flavor',
  'playerCount',
  'cardId',
]);
