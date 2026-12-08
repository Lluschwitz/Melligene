import { iconUrl, typeEmblem } from '../lib/icons.js';
import {
  alignFlex,
  cssTextShadow,
  hexClipPath,
  layerZIndex,
} from '../lib/defaultLayout.js';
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
  if (card.id) return `Larva #${card.id}`;
  return 'Untitled';
}

function centeredStyle(el, extra = {}, { rotate = true } = {}) {
  const rot = rotate ? el.rotation || 0 : 0;
  const fit = !!el.fitWidth;
  return {
    top: el.y,
    left: '50%',
    width: fit ? 'max-content' : el.width,
    maxWidth: fit ? el.width || undefined : undefined,
    height: el.height,
    transform: `translateX(calc(-50% + ${el.x || 0}px))${rot ? ` rotate(${rot}deg)` : ''}`,
    transformOrigin: 'center center',
    ...extra,
  };
}

function cornerStyle(el, extra = {}) {
  const rot = el.rotation || 0;
  const fit = !!el.fitWidth;
  return {
    top: el.y,
    left: el.x,
    width: fit ? 'max-content' : el.width,
    maxWidth: fit ? el.width || undefined : undefined,
    height: el.height,
    transform: rot ? `rotate(${rot}deg)` : undefined,
    transformOrigin: 'center center',
    ...extra,
  };
}

/** x is inset from the right edge */
function cornerStyleRight(el, extra = {}) {
  const rot = el.rotation || 0;
  const fit = !!el.fitWidth;
  return {
    top: el.y,
    right: el.x,
    left: 'auto',
    width: fit ? 'max-content' : el.width,
    maxWidth: fit ? el.width || undefined : undefined,
    height: el.height,
    transform: rot ? `rotate(${rot}deg)` : undefined,
    transformOrigin: 'center center',
    ...extra,
  };
}

export function Card({
  card,
  layout,
  scale = 1,
  selectedId,
  onSelect,
  editable = false,
  className = '',
}) {
  if (!card || !layout) return null;

  const type = card.type || 'Instant';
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

  const reqEl = layout.requirement;
  const costEl = layout.cost;
  const nameEl = layout.name;
  const rjEl = layout.royalJelly;
  const p1 = layout.pennant1;
  const p2 = layout.pennant2;
  const hex = layout.hexagon;
  const tb = layout.typeBadge;
  const ef = layout.effect;
  const fl = layout.flavor;
  const pcEl = layout.playerCount;
  const idEl = layout.cardId;
  const pattern = layout.pattern || {};

  const req = (card.requirementIcons || '').trim();
  const cost = (card.cost || '').trim();
  const rj = (card.royalJelly || '').trim();
  const tags = [card.tag1, card.tag2].map(t => (t || '').trim()).filter(Boolean);
  // 1 tag → right pennant only; 2 tags → left then right
  const tagLeft = tags.length >= 2 ? tags[0] : null;
  const tagRight = tags.length >= 2 ? tags[1] : tags[0] || null;
  const playerCountText = String(card.playerCount || '').trim();
  const cardIdText = card.id != null && String(card.id).trim() !== '' ? String(card.id).trim() : '';
  const clip = hexClipPath(hex.rotation ?? 90);

  const showReq = !!req;
  const showCost = !!cost;

  const isSel = id => editable && selectedId === id;
  const z = (id) => layerZIndex(layout, id, isSel(id));

  const handleSelect = (e, id) => {
    if (!editable || !onSelect) return;
    e.stopPropagation();
    onSelect(id);
  };

  const badgeSize = tb.size || tb.width || 110;

  const rootStyle = {
    width: cw,
    height: ch,
    borderRadius: br,
    border: `${bw}px solid #000`,
    backgroundColor: theme.background,
    transform: scale !== 1 ? `scale(${scale})` : undefined,
    transformOrigin: 'top left',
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

      <div
        className={`card-el hexagon-wrap ${isSel('hexagon') ? 'selected' : ''}`}
        data-element="hexagon"
        style={{
          ...centeredStyle(hex, {}, { rotate: false }),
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

      {(showReq || editable) && (
        <div
          className={`card-el stat-box-wrap ${isSel('requirement') ? 'selected' : ''}`}
          data-element="requirement"
          style={{
            ...cornerStyle({ ...reqEl, x: 0, fitWidth: reqEl.fitText ? false : reqEl.fitWidth }),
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
              background: theme.primary,
              borderWidth: reqEl.borderWidth,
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

      {(showCost || editable) && (
        <div
          className={`card-el stat-box-wrap ${isSel('cost') ? 'selected' : ''}`}
          data-element="cost"
          style={{
            ...cornerStyle({ ...costEl, x: 0, fitWidth: costEl.fitText ? false : costEl.fitWidth }),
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
              background: theme.primary,
              borderWidth: costEl.borderWidth,
              padding: costEl.padding,
              fontWeight: costEl.fontWeight,
              width: costEl.fitText || !costEl.fitWidth ? '100%' : 'max-content',
              height: '100%',
              ...(!costEl.fitText ? alignFlex(costEl.alignX, costEl.alignY) : null),
            }}
          >
            {showCost ? renderFieldIcons(cost, costEl.iconEm) : 'Cost'}
          </FitText>
        </div>
      )}

      <div
        className={`card-el name-wrap ${isSel('name') ? 'selected' : ''}`}
        data-element="name"
        style={{
          ...centeredStyle({ ...nameEl, fitWidth: nameEl.fitText ? false : nameEl.fitWidth }),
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
            background: theme.primary,
            borderWidth: nameEl.borderWidth,
            padding: `${nameEl.paddingY}px ${nameEl.paddingX}px`,
            fontWeight: nameEl.fontWeight,
            width: nameEl.fitText || !nameEl.fitWidth ? '100%' : 'max-content',
            height: '100%',
            textShadow: cssTextShadow(nameEl.dropShadow),
            ...(!nameEl.fitText ? alignFlex(nameEl.alignX, nameEl.alignY) : null),
          }}
        >
          {displayName(card)}
        </FitText>
      </div>

      {(rj || editable) && (
        <div
          className={`card-el rj-wrap ${isSel('royalJelly') ? 'selected' : ''}`}
          data-element="royalJelly"
          style={{
            ...cornerStyle({ ...rjEl, x: 0, fitWidth: rjEl.fitText ? false : rjEl.fitWidth }),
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
              background: theme.primary,
              borderWidth: rjEl.borderWidth,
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

      {(tagLeft || editable) && (
        <div
          className={`card-el pennant-wrap ${isSel('pennant1') ? 'selected' : ''}`}
          data-element="pennant1"
          style={{
            ...cornerStyle(p1),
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

      {(tagRight || editable) && (
        <div
          className={`card-el pennant-wrap ${isSel('pennant2') ? 'selected' : ''}`}
          data-element="pennant2"
          style={{
            ...cornerStyle(p2),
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

      <div
        className={`card-el type-badge type-badge--${badgeVariant} ${isSel('typeBadge') ? 'selected' : ''}`}
        data-element="typeBadge"
        style={{
          top: tb.y || 0,
          left: '50%',
          width: badgeSize,
          height: badgeSize,
          background: theme.primary,
          borderWidth: tb.borderWidth,
          zIndex: z('typeBadge'),
          // Instant = diamond (45° base); Passive = rounded rect; Income = circle
          transform: `translateX(calc(-50% + ${tb.x || 0}px)) rotate(${
            (tb.rotation || 0) + (badgeVariant === 'instant' ? 45 : 0)
          }deg)`,
          transformOrigin: 'center center',
        }}
        onClick={e => handleSelect(e, 'typeBadge')}
      >
        <TypeBadgeIcon type={type} size={badgeSize * (tb.iconScale || 0.7)} />
      </div>

      <div
        className={`card-el effect-text ${isSel('effect') ? 'selected' : ''}`}
        data-element="effect"
        style={{
          ...centeredStyle(ef),
          zIndex: z('effect'),
          display: 'flex',
          // FitText owns alignment when scale-to-container is on (matches export)
          ...(!ef.fitText ? alignFlex(ef.alignX, ef.alignY) : null),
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
            textAlign: ef.alignX === 'left' ? 'left' : ef.alignX === 'right' ? 'right' : 'center',
          }}
        >
          {renderEffect(card.effect, ef.iconEm)}
        </FitText>
      </div>

      {(card.flavor || '').trim() ? (
        <div
          className={`card-el flavor-text ${isSel('flavor') ? 'selected' : ''}`}
          data-element="flavor"
          style={{
            ...centeredStyle(fl),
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
              textAlign: fl.alignX === 'left' ? 'left' : fl.alignX === 'right' ? 'right' : 'center',
              ...(!fl.fitText
                ? { display: 'flex', ...alignFlex(fl.alignX, fl.alignY) }
                : null),
            }}
          >
            {card.flavor}
          </FitText>
        </div>
      ) : (
        editable && (
          <div
            className={`card-el flavor-text flavor-placeholder ${isSel('flavor') ? 'selected' : ''}`}
            data-element="flavor"
            style={{
              ...centeredStyle(fl),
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
                ...(!fl.fitText
                  ? { display: 'flex', ...alignFlex(fl.alignX, fl.alignY) }
                  : null),
              }}
            >
              {FLAVOR_PLACEHOLDER}
            </FitText>
          </div>
        )
      )}

      {(playerCountText || editable) && pcEl && (
        <div
          className={`card-el meta-text ${isSel('playerCount') ? 'selected' : ''}`}
          data-element="playerCount"
          style={{
            ...cornerStyle({ ...pcEl, fitWidth: pcEl.fitText ? false : pcEl.fitWidth }),
            zIndex: z('playerCount'),
            display: 'flex',
            ...(!pcEl.fitText ? alignFlex(pcEl.alignX, pcEl.alignY) : null),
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
            ...cornerStyleRight({ ...idEl, fitWidth: idEl.fitText ? false : idEl.fitWidth }),
            zIndex: z('cardId'),
            display: 'flex',
            ...(!idEl.fitText ? alignFlex(idEl.alignX, idEl.alignY) : null),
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
        </div>
      )}
    </div>
  );
}
