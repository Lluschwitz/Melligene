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

/**
 * Card types that have their own layout (canvas size + element set) instead of the Larva layout.
 * Their layouts live in `layout.variants[type]`.
 */
export const VARIANT_TYPES = ['Quest', 'Bounty', 'Final Feast', 'Role'];

const PORTRAIT_CANVAS = { width: 750, height: 1050, borderRadius: 28, borderWidth: 8 };
const LANDSCAPE_CANVAS = { width: 1050, height: 750, borderRadius: 28, borderWidth: 8 };

/** Element ids that live inside a variant but are not elements themselves */
const VARIANT_RESERVED = new Set(['canvas', 'layerOrder', 'pattern']);

function textEl(o = {}) {
  return {
    x: 0,
    y: 0,
    width: 100,
    height: 40,
    rotation: 0,
    anchor: 'center',
    fitWidth: false,
    fitText: false,
    alignX: 'center',
    alignY: 'middle',
    fontSize: 20,
    lineHeight: 1.3,
    fontWeight: 500,
    padding: 0,
    iconEm: 1,
    dropShadow: ds(),
    ...o,
  };
}

function metaEl(o = {}) {
  return {
    x: 16,
    y: 0,
    width: 160,
    height: 28,
    rotation: 0,
    anchor: 'left',
    fitWidth: true,
    fitText: false,
    alignX: 'left',
    alignY: 'middle',
    fontSize: 15,
    fontWeight: 600,
    color: '#666666',
    dropShadow: ds(),
    ...o,
  };
}

function artEl(o = {}) {
  return {
    x: 0,
    y: 0,
    width: 750,
    height: 400,
    rotation: 0,
    anchor: 'center',
    borderWidth: 0,
    borderSides: '',
    radius: '0',
    fadeBottom: 0,
    ...o,
  };
}

const FLAVOR_SHADOW = { enabled: true, color: '#000000', opacity: 0.25, angle: 45, distance: 2, blur: 5 };

/**
 * Per-card-type layouts, matched to the mock ups. Coordinates are measured from the
 * inside edge of the card border (same as every other element).
 */
function buildDefaultVariants() {
  return {
    // Portrait: text panel on top, art below, Royal Jelly tab + Quest emblem on the seam
    Quest: {
      canvas: { ...PORTRAIT_CANVAS },
      layerOrder: ['art', 'label', 'effect', 'flavor', 'playerCount', 'cardId', 'royalJelly', 'typeBadge'],
      art: artEl({ y: 513, width: 750, height: 530, borderWidth: 10, borderSides: 't' }),
      label: textEl({
        y: 40,
        width: 700,
        height: 78,
        fontSize: 52,
        fontWeight: 500,
        text: 'To complete:',
      }),
      effect: textEl({ y: 125, width: 700, height: 270, fitText: true, fontSize: 52, lineHeight: 1.2 }),
      flavor: textEl({
        y: 398,
        width: 636,
        height: 26,
        fontSize: 16,
        lineHeight: 1.3,
        fontWeight: 400,
        color: '#707070',
        dropShadow: { ...FLAVOR_SHADOW },
      }),
      royalJelly: {
        x: 0,
        y: 433,
        width: 260,
        height: 156,
        rotation: 0,
        anchor: 'left',
        fitWidth: true,
        fitText: false,
        alignX: 'center',
        alignY: 'middle',
        fontSize: 84,
        fontWeight: 500,
        paddingX: 14,
        paddingY: 6,
        borderWidth: 10,
        borderSides: 'trb',
        radius: '0 46px 46px 0',
        iconEm: 1,
        appendIcon: '(Royal Jelly)',
        dropShadow: ds(),
      },
      typeBadge: {
        x: 0,
        y: 438,
        width: 160,
        height: 160,
        size: 160,
        rotation: 0,
        anchor: 'center',
        shape: 'circle',
        borderWidth: 10,
        iconScale: 0.62,
        positionMode: 'absolute',
      },
      playerCount: metaEl({ x: 18, y: 10 }),
      cardId: metaEl({ x: 18, y: 10, anchor: 'right', alignX: 'right', width: 80 }),
    },

    // Landscape: art strip fading into the card, Bounty tab | name pill | Royal Jelly tab, big text
    Bounty: {
      canvas: { ...LANDSCAPE_CANVAS },
      layerOrder: ['art', 'effect', 'playerCount', 'cardId', 'name', 'typeBadge', 'royalJelly'],
      art: artEl({ y: 0, width: 1050, height: 230, fadeBottom: 90 }),
      typeBadge: {
        x: 0,
        y: 26,
        width: 168,
        height: 157,
        size: 168,
        rotation: 0,
        anchor: 'left',
        shape: 'tab',
        borderWidth: 10,
        borderSides: 'trb',
        radius: '0 80px 80px 0',
        iconScale: 0.6,
        positionMode: 'absolute',
      },
      name: {
        x: 0,
        y: 26,
        width: 662,
        height: 157,
        rotation: 0,
        anchor: 'center',
        fitWidth: false,
        fitText: true,
        alignX: 'center',
        alignY: 'middle',
        fontSize: 76,
        fontWeight: 700,
        paddingX: 28,
        paddingY: 8,
        borderWidth: 10,
        radius: '999px',
        iconEm: 1,
        dropShadow: ds(),
      },
      royalJelly: {
        x: 0,
        y: 26,
        width: 167,
        height: 157,
        rotation: 0,
        anchor: 'right',
        fitWidth: false,
        fitText: true,
        alignX: 'center',
        alignY: 'middle',
        fontSize: 76,
        fontWeight: 500,
        paddingX: 18,
        paddingY: 6,
        borderWidth: 10,
        borderSides: 'tbl',
        radius: '80px 0 0 80px',
        iconEm: 1,
        appendIcon: '(Royal Jelly)',
        dropShadow: ds(),
      },
      effect: textEl({ y: 200, width: 1000, height: 490, fitText: true, fontSize: 72, lineHeight: 1.2 }),
      playerCount: metaEl({ x: 18, y: 704 }),
      cardId: metaEl({ x: 18, y: 704, anchor: 'right', alignX: 'right', width: 80 }),
    },

    // Landscape: honeycomb art, emblem over a wide name pill, category line, 1st / 2nd place scoring
    'Final Feast': {
      canvas: { ...LANDSCAPE_CANVAS },
      layerOrder: [
        'art',
        'effect',
        'flavor',
        'spot1',
        'spot2',
        'score1',
        'score2',
        'static1',
        'static2',
        'cardId',
        'name',
        'typeBadge',
      ],
      art: artEl({ y: 0, width: 1050, height: 230, fadeBottom: 90 }),
      typeBadge: {
        x: 0,
        y: 10,
        width: 152,
        height: 152,
        size: 152,
        rotation: 0,
        anchor: 'center',
        shape: 'circle',
        borderWidth: 10,
        iconScale: 0.72,
        positionMode: 'absolute',
      },
      name: {
        x: 0,
        y: 128,
        width: 842,
        height: 161,
        rotation: 0,
        anchor: 'center',
        fitWidth: false,
        fitText: true,
        alignX: 'center',
        alignY: 'middle',
        fontSize: 76,
        fontWeight: 700,
        paddingX: 30,
        paddingY: 8,
        borderWidth: 10,
        radius: '999px',
        iconEm: 1,
        dropShadow: ds(),
      },
      effect: textEl({ y: 298, width: 1000, height: 190, fitText: true, fontSize: 68, lineHeight: 1.3 }),
      spot1: { x: 31, y: 510, width: 128, height: 154, rotation: 0, anchor: 'left', image: 'Bee Spot.png' },
      spot2: { x: 546, y: 510, width: 128, height: 154, rotation: 0, anchor: 'left', image: 'Bee Spot.png' },
      score1: scoreEl({ x: 204, y: 505 }),
      score2: scoreEl({ x: 719, y: 505 }),
      static1: textEl({ x: 204, y: 612, width: 270, height: 62, anchor: 'left', fontSize: 24, lineHeight: 1.2 }),
      static2: textEl({ x: 719, y: 612, width: 270, height: 62, anchor: 'left', fontSize: 24, lineHeight: 1.2 }),
      flavor: textEl({
        y: 676,
        width: 960,
        height: 50,
        fitText: true,
        fontSize: 13,
        lineHeight: 1.25,
        fontWeight: 400,
        color: '#707070',
        dropShadow: ds(),
      }),
      cardId: metaEl({ x: 18, y: 704, anchor: 'right', alignX: 'right', width: 80 }),
    },

    // Landscape: full-bleed art, name + effect panels on the left, ID and Honey cost on the panel edge
    Role: {
      canvas: { ...LANDSCAPE_CANVAS },
      layerOrder: ['art', 'name', 'effect', 'pennant2', 'cardId', 'cost'],
      art: artEl({ y: 0, width: 1050, height: 750 }),
      name: {
        x: 23,
        y: 8,
        width: 463,
        height: 242,
        rotation: 0,
        anchor: 'left',
        fitWidth: false,
        fitText: true,
        alignX: 'center',
        alignY: 'middle',
        fontSize: 68,
        lineHeight: 1.3,
        fontWeight: 700,
        paddingX: 18,
        paddingY: 14,
        borderWidth: 10,
        radius: '50px 12px 55px 3px',
        background: 'primary',
        fillOpacity: 0.88,
        iconEm: 1,
        dropShadow: ds(),
      },
      effect: textEl({
        x: 23,
        y: 265,
        width: 463,
        height: 430,
        anchor: 'left',
        fitText: true,
        fontSize: 38,
        lineHeight: 1.25,
        padding: 18,
        background: 'primary',
        fillOpacity: 0.88,
        borderWidth: 10,
        borderSides: 'trbl',
        radius: '48px',
      }),
      pennant2: {
        x: 22,
        y: 0,
        width: 100,
        height: 150,
        rotation: 0,
        anchor: 'right',
        borderWidth: 8,
        iconSize: 78,
        iconOffsetX: 0,
        iconOffsetY: 5,
        iconAlignX: 'center',
        iconAlignY: 'middle',
      },
      cardId: metaEl({
        x: 12,
        y: 650,
        width: 64,
        height: 64,
        anchor: 'left',
        fitWidth: false,
        alignX: 'center',
        fontSize: 38,
        fontWeight: 500,
        color: '#111111',
        background: 'primary',
        fillOpacity: 1,
        borderWidth: 8,
        borderSides: 'trbl',
        radius: '32px',
      }),
      cost: {
        x: 399,
        y: 650,
        width: 124,
        height: 64,
        rotation: 0,
        anchor: 'left',
        fitWidth: false,
        fitText: true,
        alignX: 'center',
        alignY: 'middle',
        padding: 6,
        fontSize: 42,
        fontWeight: 500,
        borderWidth: 8,
        borderSides: 'trbl',
        radius: '32px',
        iconEm: 1,
        appendIcon: '(Honey)',
        dropShadow: ds(),
      },
    },
  };
}

function scoreEl(o = {}) {
  return {
    x: 0,
    y: 0,
    width: 270,
    height: 96,
    rotation: 0,
    anchor: 'left',
    alignX: 'center',
    alignY: 'middle',
    fontSize: 100,
    fontWeight: 500,
    iconEm: 0.88,
    gap: 14,
    perFontSize: 26,
    perOffsetY: -22,
    dropShadow: ds(),
    ...o,
  };
}

export const DEFAULT_LAYOUT = {
  iconsDir: '../',
  canvas: { ...PORTRAIT_CANVAS },
  pattern: { ...DEFAULT_PATTERN },
  themes: {
    Instant: { primary: '#FFD666', background: '#FFF5D6', patternOpacity: 0.18, badgeVariant: 'instant' },
    Passive: { primary: '#7AA7F7', background: '#DCE8FC', patternOpacity: 0.18, badgeVariant: 'passive' },
    Income: { primary: '#E66A6A', background: '#F9DADA', patternOpacity: 0.18, badgeVariant: 'income' },

    // Colors sampled from the mock ups
    Quest: { primary: '#93C47D', background: '#D9EAD3', patternOpacity: 0.18, badgeVariant: 'quest' },
    Role: { primary: '#C9DAF8', background: '#E6EEFC', patternOpacity: 0.18, badgeVariant: 'role' },
    Bounty: { primary: '#FFD966', background: '#FFF2CC', patternOpacity: 0.18, badgeVariant: 'bounty' },
    'Final Feast': {
      primary: '#FFD966',
      background: '#FFF2CC',
      patternOpacity: 0.18,
      badgeVariant: 'finalFeast',
    },
    Action: { primary: '#0891B2', background: '#D9F6FB', patternOpacity: 0.18, badgeVariant: 'action' },
  },
  variants: buildDefaultVariants(),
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

/** Larva layout: element ids that are centered horizontally (x is offset from center) */
export const CENTERED_ELEMENTS = new Set(['name', 'hexagon', 'typeBadge', 'effect', 'flavor']);

/** Larva layout: elements flush to the card's left edge (x locked at 0) */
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
  'art',
  'label',
  'spot1',
  'spot2',
  'score1',
  'score2',
  'static1',
  'static2',
]);

/** Larva layout: corner elements whose x is inset from the right edge */
export const RIGHT_ANCHORED_ELEMENTS = new Set(['cardId']);

/**
 * Horizontal anchor of an element: 'left' (x from left edge), 'center' (x offset from the
 * middle) or 'right' (x inset from the right edge). Per-type layouts set `anchor` explicitly;
 * the Larva layout falls back to the id sets above.
 */
export function anchorOf(layout, id) {
  const a = layout?.[id]?.anchor;
  if (a === 'left' || a === 'center' || a === 'right') return a;
  if (CENTERED_ELEMENTS.has(id)) return 'center';
  if (RIGHT_ANCHORED_ELEMENTS.has(id)) return 'right';
  return 'left';
}

/** Larva requirement / cost / royal jelly tabs are glued to the left edge (x is ignored) */
export function isEdgeLocked(layout, id) {
  return !layout?.variant && LEFT_EDGE_ELEMENTS.has(id);
}

/** Variant key (card type) when this card type has its own layout, else null */
export function variantKeyFor(layout, type) {
  const v = layout?.variants;
  return v && type && Object.prototype.hasOwnProperty.call(v, type) ? type : null;
}

/**
 * Flat layout for one card type. Card types without a variant (the three Larva types, Action)
 * use the base layout unchanged; the others get their own canvas, elements and render order.
 * The result has the same shape as the base layout plus `variant: <type>`.
 */
export function resolveLayout(layout, type) {
  const key = variantKeyFor(layout, type);
  if (!key) return layout;
  const { canvas, layerOrder, pattern, ...elements } = layout.variants[key];
  return {
    iconsDir: layout.iconsDir,
    themes: layout.themes,
    pattern: { ...layout.pattern, ...(pattern || {}) },
    canvas: { ...layout.canvas, ...(canvas || {}) },
    layerOrder: layerOrder?.length ? layerOrder : Object.keys(elements),
    ...elements,
    variant: key,
  };
}

/** CSS border-width shorthand for a "trbl" side string (e.g. "trb" = no left border) */
export function sidesWidth(sides, bw) {
  const s = String(sides ?? 'trbl');
  return ['t', 'r', 'b', 'l'].map(k => `${s.includes(k) ? bw : 0}px`).join(' ');
}

/** Fill color for an element: 'primary' | 'background' | 'none' | any CSS color, with optional alpha */
export function fillColor(bg, theme, opacity = 1) {
  if (bg === 'none') return 'transparent';
  const base = bg === 'background' ? theme.background : bg == null || bg === 'primary' ? theme.primary : bg;
  const o = Number(opacity);
  return Number.isFinite(o) && o < 1 && /^#/.test(base) ? hexToRgba(base, Math.max(0, o)) : base;
}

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

export function hexToRgba(hex, alpha) {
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

  // Per-type layouts: keep each variant's render order complete (and free of stale ids)
  for (const [key, v] of Object.entries(merged.variants || {})) {
    if (!v || typeof v !== 'object') {
      delete merged.variants[key];
      continue;
    }
    const ids = Object.keys(v).filter(k => !VARIANT_RESERVED.has(k) && v[k] && typeof v[k] === 'object');
    const order = Array.isArray(v.layerOrder) ? v.layerOrder.filter(id => ids.includes(id)) : [];
    for (const id of ids) {
      if (!order.includes(id)) order.push(id);
    }
    v.layerOrder = order;
  }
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
  art: 'Art',
  label: 'Label',
  spot1: '1st Place Spot',
  spot2: '2nd Place Spot',
  score1: '1st Place Score',
  score2: '2nd Place Score',
  static1: '1st Place Static',
  static2: '2nd Place Static',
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
  'label',
  'score1',
  'score2',
  'static1',
  'static2',
]);
