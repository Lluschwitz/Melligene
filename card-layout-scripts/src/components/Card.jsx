import { iconUrl, typeEmblem } from '../lib/icons.js';
import {
  alignFlex,
  anchorOf,
  cssTextShadow,
  fillColor,
  hexClipPath,
  isEdgeLocked,
  layerZIndex,
  resolveLayout,
  sidesWidth,
} from '../lib/defaultLayout.js';
import { signed, staticLine, withIcon } from '../lib/cardFormat.js';
import { renderEffect, renderFieldIcons, renderTagIcon } from '../lib/parseText.jsx';
import { FitText } from './FitText.jsx';
import './Card.css';

const FLAVOR_PLACEHOLDER = '---------- flavor text ----------';

/**
 * Plus texture. opts: { size, spacing, thickness, mode: 'grid'|'brick'|'checkerboard' }
 * Uses a single filled path per plus so the center isn't double-dark from overlapping strokes.
 */
function crosshatchDataUrl(opacity = 0.18, opts = {}) {
  const o = Math.max(0, Math.min(1, opacity));
  const spacing = Math.max(8, Number(opts.spacing) || 28);
  const size = Math.max(4, Number(opts.size) || 12);
  const half = size / 2;
  const thick = Math.max(0.5, Number(opts.thickness) || 1.4);
  const t = thick / 2;
  const mode = opts.mode === 'grid' || opts.mode === 'checkerboard' ? opts.mode : 'brick';
  // Filled cross — uniform alpha (no overlapping stroke darkening at the hub)
  const plus = (cx, cy) => {
    const top = cy - half;
    const bot = cy + half;
    const left = cx - half;
    const right = cx + half;
    return (
      `<path d="M${cx - t} ${top}H${cx + t}V${cy - t}H${right}V${cy + t}H${cx + t}V${bot}H${cx - t}V${cy + t}H${left}V${cy - t}H${cx - t}Z"/>`
    );
  };

  let svg;
  if (mode === 'grid') {
    const c = spacing / 2;
    svg =
      `<svg xmlns="http://www.w3.org/2000/svg" width="${spacing}" height="${spacing}">` +
      `<g fill="rgba(0,0,0,${o})">` +
      plus(c, c) +
      `</g></svg>`;
  } else if (mode === 'checkerboard') {
    // Square grid, only every other cell (diagonal)
    const w = spacing * 2;
    const h = spacing * 2;
    const c0 = spacing / 2;
    const c1 = spacing + spacing / 2;
    svg =
      `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">` +
      `<g fill="rgba(0,0,0,${o})">` +
      plus(c0, c0) +
      plus(c1, c1) +
      `</g></svg>`;
  } else {
    const w = spacing * 2;
    const h = spacing * 2;
    const c0 = spacing / 2;
    const c1 = spacing + spacing / 2;
    const r1 = spacing + spacing / 2;
    svg =
      `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">` +
      `<g fill="rgba(0,0,0,${o})">` +
      plus(c0, c0) +
      plus(c1, c0) +
      plus(spacing, r1) +
      plus(0, r1) +
      plus(w, r1) +
      `</g></svg>`;
  }
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

function TypeBadgeIcon({ type, size }) {
  const file = typeEmblem(type);
  if (!file) return null;
  return (
    <img
      className="type-badge-icon"
      src={iconUrl(file)}
      alt={type}
      draggable={false}
      style={{ width: size, height: size }}
    />
  );
}

function pennantPath(w, h) {
  const tipY = h * 0.78;
  return [`M 0 0`, `L ${w} 0`, `L ${w} ${tipY}`, `L ${w / 2} ${h}`, `L 0 ${tipY}`, 'Z'].join(' ');
}

function pennantIconSlotStyle(el) {
  const flex = alignFlex(el.iconAlignX || 'center', el.iconAlignY || 'middle');
  const ox = el.iconOffsetX || 0;
  const oy = el.iconOffsetY || 0;
  return {
    ...flex,
    transform: ox || oy ? `translate(${ox}px, ${oy}px)` : undefined,
  };
}

function Pennant({ width, height, borderWidth, fill, iconSlotStyle, children }) {
  const bw = Math.max(1, borderWidth || 4);
  return (
    <div className="pennant" style={{ width, height }}>
      <svg
        className="pennant-svg"
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        overflow="visible"
      >
        <path
          d={pennantPath(width, height)}
          fill={fill}
          stroke="#000"
          strokeWidth={bw * 2}
          strokeLinejoin="round"
          paintOrder="stroke fill"
        />
      </svg>
      <div className="pennant-inner" style={iconSlotStyle}>
        {children}
      </div>
    </div>
  );
}

function displayName(card) {
  const n = (card.name || '').trim();
  if (n) return n;
  const prefix = ['Quest', 'Bounty', 'Final Feast', 'Role'].includes(card.type) ? card.type : 'Larva';
  if (card.id) return `${prefix} #${card.id}`;
  return 'Untitled';
}

/**
 * Absolute position for an element. `anchor`:
 *  - 'center': x is an offset from the horizontal middle of the card
 *  - 'left':   x is the distance from the left edge
 *  - 'right':  x is the inset from the right edge
 */
function placeStyle(el, anchor = 'left', extra = {}, { rotate = true } = {}) {
  const rot = rotate ? el.rotation || 0 : 0;
  const fit = !!el.fitWidth;
  const base = {
    top: el.y,
    width: fit ? 'max-content' : el.width,
    maxWidth: fit ? el.width || undefined : undefined,
    height: el.height,
    transformOrigin: 'center center',
  };
  if (anchor === 'center') {
    return {
      ...base,
      left: '50%',
      transform: `translateX(calc(-50% + ${el.x || 0}px))${rot ? ` rotate(${rot}deg)` : ''}`,
      ...extra,
    };
  }
  if (anchor === 'right') {
    return {
      ...base,
      right: el.x || 0,
      left: 'auto',
      transform: rot ? `rotate(${rot}deg)` : undefined,
      ...extra,
    };
  }
  return {
    ...base,
    left: el.x || 0,
    transform: rot ? `rotate(${rot}deg)` : undefined,
    ...extra,
  };
}

/**
 * Border + fill for the flat tabs (requirement / cost / royal jelly / tab-shaped badge).
 * A tab is open on the side that touches the card edge: no left border when anchored left,
 * no right border when anchored right (override with `borderSides`, e.g. "trbl" for a full box).
 */
function tabStyle(el, anchor, theme) {
  const bw = el.borderWidth ?? 4;
  const sides = el.borderSides ?? (anchor === 'right' ? 'tbl' : 'trb');
  return {
    background: fillColor(el.background, theme, el.fillOpacity),
    borderStyle: 'solid',
    borderColor: '#000',
    borderWidth: sidesWidth(sides, bw),
    borderRadius: el.radius || (anchor === 'right' ? '14px 0 0 14px' : '0 14px 14px 0'),
  };
}

/** Optional filled + bordered panel behind text elements (`background` set on the element) */
function boxDecor(el, theme) {
  if (!el?.background || el.background === 'none') return null;
  const bw = el.borderWidth || 0;
  return {
    background: fillColor(el.background, theme, el.fillOpacity),
    borderStyle: bw ? 'solid' : 'none',
    borderColor: '#000',
    borderWidth: sidesWidth(el.borderSides, bw),
    borderRadius: el.radius,
  };
}

/** Centered text (or left/right) as a flex child of a `FitText` host */
/** Space kept free at the bottom of a box for its caption (e.g. "Turn order"). */
function captionReserve(el) {
  if (!el?.caption) return 0;
  return Math.round((el.captionSize || 16) * 1.15 + (el.captionOffsetY ?? 4));
}

/** Small label pinned to the bottom of a box, under its main value. */
/** inset: border width to stay inside when the border is drawn on an inner element (cost). */
function Caption({ el, inset = 0 }) {
  if (!el?.caption) return null;
  return (
    <div
      className="card-caption"
      style={{
        position: 'absolute',
        left: inset,
        right: inset,
        bottom: (el.captionOffsetY ?? 4) + inset,
        fontSize: el.captionSize || 16,
        fontWeight: el.captionWeight || 400,
        lineHeight: 1.15,
        textAlign: 'center',
        whiteSpace: 'nowrap',
        color: el.color || '#111111',
        pointerEvents: 'none',
        zIndex: 1,
      }}
    >
      {el.caption}
    </div>
  );
}

function textAlignOf(el) {
  return el.alignX === 'left' ? 'left' : el.alignX === 'right' ? 'right' : 'center';
}

export function Card({
  card,
  layout: baseLayout,
  scale = 1,
  selectedId,
  onSelect,
  editable = false,
  className = '',
}) {
  if (!card || !baseLayout) return null;

  const type = card.type || 'Instant';
  // Quest / Bounty / Final Feast / Role have their own layouts; everything else uses the base one
  const layout = resolveLayout(baseLayout, type);
  const theme = layout.themes?.[type] || layout.themes?.Instant || {
    primary: '#FFD666',
    background: '#FFF5D6',
    patternOpacity: 0.18,
  };
  const badgeVariant =
    layout.themes?.[type]?.badgeVariant ||
    (type === 'Instant' ? 'instant' : type === 'Passive' ? 'passive' : 'income');

  const cw = layout.canvas.width;
  const ch = layout.canvas.height;
  const br = layout.canvas.borderRadius;
  const bw = layout.canvas.borderWidth;

  const anchor = id => anchorOf(layout, id);

  const reqEl = layout.requirement;
  const costEl = layout.cost;
  const nameEl = layout.name;
  const rjEl = layout.royalJelly;
  const p1 = layout.pennant1;
  const p2 = layout.pennant2;
  const hex = layout.hexagon;
  const art = layout.art;
  const tb = layout.typeBadge;
  const lb = layout.label;
  const ef = layout.effect;
  const fl = layout.flavor;
  const pcEl = layout.playerCount;
  const idEl = layout.cardId;
  const pattern = layout.pattern || {};

  const req = withIcon(card.requirementIcons, reqEl?.appendIcon);
  const cost = withIcon(card.cost, costEl?.appendIcon);
  const rj = withIcon(card.royalJelly, rjEl?.appendIcon);
  const tags = [card.tag1, card.tag2].map(t => (t || '').trim()).filter(Boolean);
  // 1 tag → right pennant only; 2 tags → left then right
  const tagLeft = tags.length >= 2 ? tags[0] : null;
  const tagRight = tags.length >= 2 ? tags[1] : tags[0] || null;
  const playerCountText = String(card.playerCount || '').trim();
  const cardIdText = card.id != null && String(card.id).trim() !== '' ? String(card.id).trim() : '';
  const clip = hex ? hexClipPath(hex.rotation ?? 90) : '';

  const showReq = !!req;
  const showCost = !!cost;

  const isSel = id => editable && selectedId === id;
  const z = (id) => layerZIndex(layout, id, isSel(id));

  const handleSelect = (e, id) => {
    if (!editable || !onSelect) return;
    e.stopPropagation();
    onSelect(id);
  };

  const rootStyle = {
    width: cw,
    height: ch,
    borderRadius: br,
    border: `${bw}px solid #000`,
    backgroundColor: theme.background,
    transform: scale !== 1 ? `scale(${scale})` : undefined,
    transformOrigin: 'top left',
  };

  // Type badge: round/diamond/square emblem, or a flat tab that touches a card edge
  const badgeTab = tb?.shape === 'tab';
  const badgeSize = tb ? tb.size || tb.width || 110 : 0;
  const badgeClass = tb?.shape === 'circle' ? 'income' : badgeTab ? 'tab' : badgeVariant;

  // Final Feast scoring columns
  const scoreCols = [
    { n: 1, score: String(card.scoring1 || '').trim(), stat: String(card.static1 || '').trim() },
    { n: 2, score: String(card.scoring2 || '').trim(), stat: String(card.static2 || '').trim() },
  ];
  const perTag = (card.tag1 || '').trim();

  const renderScore = (col) => {
    const el = layout[`score${col.n}`];
    if (!el) return null;
    const id = `score${col.n}`;
    const present = !!col.score;
    if (!present && !editable) return null;
    const perSize = el.perFontSize || 26;
    const perIcon = perTag ? renderTagIcon(perTag, Math.round(perSize * 1.35)) : null;
    return (
      <div
        key={id}
        className={`card-el score-wrap ${isSel(id) ? 'selected' : ''}`}
        data-element={id}
        style={{
          ...placeStyle(el, anchor(id)),
          zIndex: z(id),
          opacity: present ? 1 : 0.35,
          textShadow: cssTextShadow(el.dropShadow),
        }}
        onClick={e => handleSelect(e, id)}
      >
        <div
          className="score-row"
          style={{
            justifyContent: alignFlex(el.alignX, el.alignY).justifyContent,
            alignItems: alignFlex(el.alignX, el.alignY).alignItems,
            gap: el.gap ?? 14,
            fontSize: el.fontSize,
            fontWeight: el.fontWeight,
          }}
        >
          <span>{present ? col.score : '0'}</span>
          {renderFieldIcons('(Royal Jelly)', el.iconEm ?? 0.88)}
          {perIcon ? (
            <span
              className="score-per"
              style={{
                fontSize: perSize,
                fontWeight: 500,
                transform: el.perOffsetY ? `translateY(${el.perOffsetY}px)` : undefined,
              }}
            >
              per
              {perIcon}
            </span>
          ) : null}
        </div>
      </div>
    );
  };

  const renderStatic = (col) => {
    const id = `static${col.n}`;
    const el = layout[id];
    if (!el) return null;
    const text = staticLine(col.stat);
    if (!text && !editable) return null;
    return (
      <div
        key={id}
        className={`card-el static-text ${isSel(id) ? 'selected' : ''}`}
        data-element={id}
        style={{
          ...placeStyle(el, anchor(id)),
          zIndex: z(id),
          display: 'flex',
          opacity: text ? 1 : 0.35,
          ...(!el.fitText ? alignFlex(el.alignX, el.alignY) : null),
        }}
        onClick={e => handleSelect(e, id)}
      >
        <FitText
          enabled={!!el.fitText}
          fontSize={el.fontSize}
          alignX={el.alignX}
          alignY={el.alignY}
          style={{
            width: el.fitText ? '100%' : undefined,
            height: el.fitText ? '100%' : undefined,
            lineHeight: el.lineHeight,
            fontWeight: el.fontWeight,
            padding: el.padding,
            textShadow: cssTextShadow(el.dropShadow),
            textAlign: textAlignOf(el),
          }}
        >
          {text || signed('0') + ' Royal Jelly at the end of the game'}
        </FitText>
      </div>
    );
  };

  const renderSpot = (col) => {
    const id = `spot${col.n}`;
    const el = layout[id];
    if (!el) return null;
    const present = !!(col.score || col.stat);
    if (!present && !editable) return null;
    return (
      <div
        key={id}
        className={`card-el spot-wrap ${isSel(id) ? 'selected' : ''}`}
        data-element={id}
        style={{ ...placeStyle(el, anchor(id)), zIndex: z(id), opacity: present ? 1 : 0.35 }}
        onClick={e => handleSelect(e, id)}
      >
        <img className="spot-img" src={iconUrl(el.image || 'Bee Spot.png')} alt="" draggable={false} />
      </div>
    );
  };

  return (
    <div
      className={`card-root ${className}`}
      style={rootStyle}
      data-card-id={card.id}
      onClick={e => {
        // Click on empty card background (not an element) deselects
        if (editable && onSelect && e.target === e.currentTarget) onSelect(null);
      }}
    >
      <div
        className="card-pattern"
        style={{
          backgroundImage: crosshatchDataUrl(theme.patternOpacity, pattern),
          backgroundRepeat: 'repeat',
        }}
      />

      {hex && (
        <div
          className={`card-el hexagon-wrap ${isSel('hexagon') ? 'selected' : ''}`}
          data-element="hexagon"
          style={{
            ...placeStyle(hex, anchor('hexagon'), {}, { rotate: false }),
            zIndex: z('hexagon'),
            '--hex-bw': `${hex.borderWidth}px`,
          }}
          onClick={e => handleSelect(e, 'hexagon')}
        >
          <div className="hex-outer" style={{ clipPath: clip }}>
            <div className="hex-inner" style={{ clipPath: clip }}>
              <div className="hex-placeholder" />
            </div>
          </div>
        </div>
      )}

      {art && (
        <div
          className={`card-el art-wrap ${isSel('art') ? 'selected' : ''}`}
          data-element="art"
          style={{
            ...placeStyle(art, anchor('art')),
            zIndex: z('art'),
            borderStyle: art.borderWidth ? 'solid' : 'none',
            borderColor: '#000',
            borderWidth: sidesWidth(art.borderSides, art.borderWidth || 0),
            borderRadius: art.radius || undefined,
            ...(art.fadeBottom
              ? {
                  WebkitMaskImage: `linear-gradient(to bottom, #000 calc(100% - ${art.fadeBottom}px), transparent)`,
                  maskImage: `linear-gradient(to bottom, #000 calc(100% - ${art.fadeBottom}px), transparent)`,
                }
              : null),
          }}
          onClick={e => handleSelect(e, 'art')}
        />
      )}

      {reqEl && (showReq || editable) && (
        <div
          className={`card-el stat-box-wrap ${isSel('requirement') ? 'selected' : ''}`}
          data-element="requirement"
          style={{
            ...placeStyle(
              {
                ...reqEl,
                x: isEdgeLocked(layout, 'requirement') ? 0 : reqEl.x,
                fitWidth: reqEl.fitText ? false : reqEl.fitWidth,
              },
              anchor('requirement')
            ),
            zIndex: z('requirement'),
            opacity: showReq ? 1 : 0.35,
            textShadow: cssTextShadow(reqEl.dropShadow),
          }}
          onClick={e => handleSelect(e, 'requirement')}
        >
          <FitText
            enabled={!!reqEl.fitText}
            fontSize={reqEl.fontSize}
            alignX={reqEl.alignX}
            alignY={reqEl.alignY}
            className="stat-box"
            style={{
              ...tabStyle(reqEl, anchor('requirement'), theme),
              padding: reqEl.padding,
              fontWeight: reqEl.fontWeight,
              width: reqEl.fitText || !reqEl.fitWidth ? '100%' : 'max-content',
              height: '100%',
              ...(!reqEl.fitText ? alignFlex(reqEl.alignX, reqEl.alignY) : null),
            }}
          >
            {showReq ? renderFieldIcons(req, reqEl.iconEm) : 'Req'}
          </FitText>
        </div>
      )}

      {costEl && (showCost || editable) && (
        <div
          className={`card-el stat-box-wrap ${isSel('cost') ? 'selected' : ''}`}
          data-element="cost"
          style={{
            ...placeStyle(
              {
                ...costEl,
                x: isEdgeLocked(layout, 'cost') ? 0 : costEl.x,
                fitWidth: costEl.fitText ? false : costEl.fitWidth,
              },
              anchor('cost')
            ),
            zIndex: z('cost'),
            opacity: showCost ? 1 : 0.35,
            textShadow: cssTextShadow(costEl.dropShadow),
          }}
          onClick={e => handleSelect(e, 'cost')}
        >
          <FitText
            enabled={!!costEl.fitText}
            fontSize={costEl.fontSize}
            alignX={costEl.alignX}
            alignY={costEl.alignY}
            className="stat-box"
            style={{
              ...tabStyle(costEl, anchor('cost'), theme),
              padding: costEl.padding,
              ...(costEl.caption
                ? { paddingBottom: (costEl.padding || 0) + captionReserve(costEl) }
                : null),
              fontWeight: costEl.fontWeight,
              width: costEl.fitText || !costEl.fitWidth ? '100%' : 'max-content',
              height: '100%',
              ...(!costEl.fitText ? alignFlex(costEl.alignX, costEl.alignY) : null),
            }}
          >
            {showCost ? renderFieldIcons(cost, costEl.iconEm) : 'Cost'}
          </FitText>
          <Caption el={costEl} inset={costEl.borderWidth ?? 4} />
        </div>
      )}

      {nameEl && (
        <div
          className={`card-el name-wrap ${isSel('name') ? 'selected' : ''}`}
          data-element="name"
          style={{
            ...placeStyle(
              { ...nameEl, fitWidth: nameEl.fitText ? false : nameEl.fitWidth },
              anchor('name')
            ),
            zIndex: z('name'),
          }}
          onClick={e => handleSelect(e, 'name')}
        >
          <FitText
            enabled={!!nameEl.fitText}
            fontSize={nameEl.fontSize}
            alignX={nameEl.alignX}
            alignY={nameEl.alignY}
            className="name-pill"
            style={{
              background: fillColor(nameEl.background, theme, nameEl.fillOpacity),
              borderWidth: nameEl.borderWidth,
              borderRadius: nameEl.radius || undefined,
              padding: `${nameEl.paddingY}px ${nameEl.paddingX}px`,
              fontWeight: nameEl.fontWeight,
              lineHeight: nameEl.lineHeight || undefined,
              width: nameEl.fitText || !nameEl.fitWidth ? '100%' : 'max-content',
              height: '100%',
              textShadow: cssTextShadow(nameEl.dropShadow),
              ...(!nameEl.fitText ? alignFlex(nameEl.alignX, nameEl.alignY) : null),
            }}
          >
            {displayName(card)}
          </FitText>
        </div>
      )}

      {rjEl && (rj || editable) && (
        <div
          className={`card-el rj-wrap ${isSel('royalJelly') ? 'selected' : ''}`}
          data-element="royalJelly"
          style={{
            ...placeStyle(
              {
                ...rjEl,
                x: isEdgeLocked(layout, 'royalJelly') ? 0 : rjEl.x,
                fitWidth: rjEl.fitText ? false : rjEl.fitWidth,
              },
              anchor('royalJelly')
            ),
            zIndex: z('royalJelly'),
            opacity: rj ? 1 : 0.35,
          }}
          onClick={e => handleSelect(e, 'royalJelly')}
        >
          <FitText
            enabled={!!rjEl.fitText}
            fontSize={rjEl.fontSize}
            alignX={rjEl.alignX}
            alignY={rjEl.alignY}
            className="rj-tab"
            style={{
              ...tabStyle(rjEl, anchor('royalJelly'), theme),
              padding: `${rjEl.paddingY}px ${rjEl.paddingX}px`,
              fontWeight: rjEl.fontWeight,
              width: rjEl.fitText || !rjEl.fitWidth ? '100%' : 'max-content',
              height: '100%',
              textShadow: cssTextShadow(rjEl.dropShadow),
              ...(!rjEl.fitText ? alignFlex(rjEl.alignX, rjEl.alignY) : null),
            }}
          >
            {rj ? renderFieldIcons(rj, rjEl.iconEm) : 'RJ'}
          </FitText>
        </div>
      )}

      {p1 && (tagLeft || editable) && (
        <div
          className={`card-el pennant-wrap ${isSel('pennant1') ? 'selected' : ''}`}
          data-element="pennant1"
          style={{
            ...placeStyle(p1, anchor('pennant1')),
            zIndex: z('pennant1'),
            '--pennant-icon': `${p1.iconSize}px`,
            opacity: tagLeft ? 1 : 0.35,
          }}
          onClick={e => handleSelect(e, 'pennant1')}
        >
          <Pennant
            width={p1.width}
            height={p1.height}
            borderWidth={p1.borderWidth}
            fill={theme.primary}
            iconSlotStyle={pennantIconSlotStyle(p1)}
          >
            {tagLeft ? renderTagIcon(tagLeft, p1.iconSize) : null}
          </Pennant>
        </div>
      )}

      {p2 && (tagRight || editable) && (
        <div
          className={`card-el pennant-wrap ${isSel('pennant2') ? 'selected' : ''}`}
          data-element="pennant2"
          style={{
            ...placeStyle(p2, anchor('pennant2')),
            zIndex: z('pennant2'),
            '--pennant-icon': `${p2.iconSize}px`,
            opacity: tagRight ? 1 : 0.35,
          }}
          onClick={e => handleSelect(e, 'pennant2')}
        >
          <Pennant
            width={p2.width}
            height={p2.height}
            borderWidth={p2.borderWidth}
            fill={theme.primary}
            iconSlotStyle={pennantIconSlotStyle(p2)}
          >
            {tagRight ? renderTagIcon(tagRight, p2.iconSize) : null}
          </Pennant>
        </div>
      )}

      {tb && (
        <div
          className={`card-el type-badge type-badge--${badgeClass} ${isSel('typeBadge') ? 'selected' : ''}`}
          data-element="typeBadge"
          style={
            badgeTab
              ? {
                  ...placeStyle({ ...tb, fitWidth: false }, anchor('typeBadge')),
                  ...tabStyle(tb, anchor('typeBadge'), theme),
                  zIndex: z('typeBadge'),
                }
              : {
                  // Instant = diamond (45° base); Passive = rounded rect; Income = circle
                  ...placeStyle(
                    {
                      ...tb,
                      width: badgeSize,
                      height: badgeSize,
                      fitWidth: false,
                      rotation: (tb.rotation || 0) + (badgeClass === 'instant' ? 45 : 0),
                    },
                    anchor('typeBadge')
                  ),
                  background: theme.primary,
                  borderWidth: tb.borderWidth,
                  zIndex: z('typeBadge'),
                }
          }
          onClick={e => handleSelect(e, 'typeBadge')}
        >
          <TypeBadgeIcon
            type={type}
            size={
              (badgeTab ? Math.min(tb.width || 0, tb.height || 0) : badgeSize) * (tb.iconScale || 0.7)
            }
          />
        </div>
      )}

      {lb && (
        <div
          className={`card-el label-text ${isSel('label') ? 'selected' : ''}`}
          data-element="label"
          style={{
            ...placeStyle(lb, anchor('label')),
            zIndex: z('label'),
            display: 'flex',
            ...(!lb.fitText ? alignFlex(lb.alignX, lb.alignY) : null),
          }}
          onClick={e => handleSelect(e, 'label')}
        >
          <FitText
            enabled={!!lb.fitText}
            fontSize={lb.fontSize}
            alignX={lb.alignX}
            alignY={lb.alignY}
            style={{
              width: lb.fitText ? '100%' : undefined,
              height: lb.fitText ? '100%' : undefined,
              lineHeight: lb.lineHeight,
              fontWeight: lb.fontWeight,
              padding: lb.padding,
              textShadow: cssTextShadow(lb.dropShadow),
              textAlign: textAlignOf(lb),
            }}
          >
            {lb.text}
          </FitText>
        </div>
      )}

      {ef && (
        <div
          className={`card-el effect-text ${isSel('effect') ? 'selected' : ''}`}
          data-element="effect"
          style={{
            ...placeStyle(ef, anchor('effect')),
            zIndex: z('effect'),
            display: 'flex',
            // FitText owns alignment when scale-to-container is on (matches export)
            ...(!ef.fitText ? alignFlex(ef.alignX, ef.alignY) : null),
            ...boxDecor(ef, theme),
          }}
          onClick={e => handleSelect(e, 'effect')}
        >
          <FitText
            enabled={!!ef.fitText}
            fontSize={ef.fontSize}
            alignX={ef.alignX}
            alignY={ef.alignY}
            className="effect-inner"
            style={{
              width: '100%',
              height: ef.fitText ? '100%' : undefined,
              lineHeight: ef.lineHeight,
              fontWeight: ef.fontWeight,
              padding: ef.padding,
              textShadow: cssTextShadow(ef.dropShadow),
              textAlign: textAlignOf(ef),
            }}
          >
            {renderEffect(card.effect, ef.iconEm)}
          </FitText>
        </div>
      )}

      {fl && ((card.flavor || '').trim() || editable) && (
        <div
          className={`card-el flavor-text ${(card.flavor || '').trim() ? '' : 'flavor-placeholder'} ${
            isSel('flavor') ? 'selected' : ''
          }`}
          data-element="flavor"
          style={{
            ...placeStyle(fl, anchor('flavor')),
            zIndex: z('flavor'),
            display: 'flex',
            ...(!fl.fitText ? alignFlex(fl.alignX, fl.alignY) : null),
          }}
          onClick={e => handleSelect(e, 'flavor')}
        >
          <FitText
            enabled={!!fl.fitText}
            fontSize={fl.fontSize}
            alignX={fl.alignX}
            alignY={fl.alignY}
            style={{
              width: fl.fitText ? '100%' : undefined,
              height: fl.fitText ? '100%' : undefined,
              lineHeight: fl.lineHeight,
              color: fl.color,
              textShadow: cssTextShadow(fl.dropShadow),
              textAlign: textAlignOf(fl),
              ...(!fl.fitText
                ? { display: 'flex', ...alignFlex(fl.alignX, fl.alignY) }
                : null),
            }}
          >
            {(card.flavor || '').trim() ? card.flavor : FLAVOR_PLACEHOLDER}
          </FitText>
        </div>
      )}

      {scoreCols.map(renderSpot)}
      {scoreCols.map(renderScore)}
      {scoreCols.map(renderStatic)}

      {(playerCountText || editable) && pcEl && (
        <div
          className={`card-el meta-text ${isSel('playerCount') ? 'selected' : ''}`}
          data-element="playerCount"
          style={{
            ...placeStyle(
              { ...pcEl, fitWidth: pcEl.fitText ? false : pcEl.fitWidth },
              anchor('playerCount')
            ),
            zIndex: z('playerCount'),
            display: 'flex',
            ...(!pcEl.fitText ? alignFlex(pcEl.alignX, pcEl.alignY) : null),
            ...boxDecor(pcEl, theme),
            opacity: playerCountText ? 1 : 0.35,
          }}
          onClick={e => handleSelect(e, 'playerCount')}
        >
          <FitText
            enabled={!!pcEl.fitText}
            fontSize={pcEl.fontSize}
            alignX={pcEl.alignX}
            alignY={pcEl.alignY}
            style={{
              width: pcEl.fitText ? '100%' : undefined,
              height: pcEl.fitText ? '100%' : undefined,
              fontWeight: pcEl.fontWeight,
              color: pcEl.color,
              textShadow: cssTextShadow(pcEl.dropShadow),
              ...(!pcEl.fitText
                ? { display: 'flex', ...alignFlex(pcEl.alignX, pcEl.alignY) }
                : null),
            }}
          >
            {playerCountText || 'Player count'}
          </FitText>
        </div>
      )}

      {(cardIdText || editable) && idEl && (
        <div
          className={`card-el meta-text ${isSel('cardId') ? 'selected' : ''}`}
          data-element="cardId"
          style={{
            ...placeStyle(
              { ...idEl, fitWidth: idEl.fitText ? false : idEl.fitWidth },
              anchor('cardId')
            ),
            zIndex: z('cardId'),
            display: 'flex',
            ...(!idEl.fitText ? alignFlex(idEl.alignX, idEl.alignY) : null),
            ...boxDecor(idEl, theme),
            ...(idEl.caption ? { paddingBottom: captionReserve(idEl) } : null),
            opacity: cardIdText ? 1 : 0.35,
          }}
          onClick={e => handleSelect(e, 'cardId')}
        >
          <FitText
            enabled={!!idEl.fitText}
            fontSize={idEl.fontSize}
            alignX={idEl.alignX}
            alignY={idEl.alignY}
            style={{
              width: idEl.fitText ? '100%' : undefined,
              height: idEl.fitText ? '100%' : undefined,
              fontWeight: idEl.fontWeight,
              color: idEl.color,
              textShadow: cssTextShadow(idEl.dropShadow),
              ...(!idEl.fitText
                ? { display: 'flex', ...alignFlex(idEl.alignX, idEl.alignY) }
                : null),
            }}
          >
            {cardIdText || 'ID'}
          </FitText>
          <Caption el={idEl} />
        </div>
      )}
    </div>
  );
}
