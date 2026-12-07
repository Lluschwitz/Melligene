import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

/** Union of text ink + inline media bounds (glyphs can extend past line boxes). */
function getInkBounds(content) {
  let top = Infinity;
  let bottom = -Infinity;
  let left = Infinity;
  let right = -Infinity;
  const add = r => {
    if (!r || (r.width <= 0 && r.height <= 0)) return;
    top = Math.min(top, r.top);
    bottom = Math.max(bottom, r.bottom);
    left = Math.min(left, r.left);
    right = Math.max(right, r.right);
  };
  try {
    const range = document.createRange();
    range.selectNodeContents(content);
    const rects = range.getClientRects();
    for (let i = 0; i < rects.length; i += 1) add(rects[i]);
  } catch {
    /* ignore */
  }
  content.querySelectorAll('img, svg').forEach(node => add(node.getBoundingClientRect()));
  if (top === Infinity) {
    const r = content.getBoundingClientRect();
    return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, height: r.height, width: r.width };
  }
  return { top, bottom, left, right, height: bottom - top, width: right - left };
}

/** Visual scale from CSS transforms (editor preview / TTS export). */
function elementScale(el) {
  const er = el.getBoundingClientRect();
  const lw = el.offsetWidth || el.clientWidth;
  const lh = el.offsetHeight || el.clientHeight;
  return {
    sx: lw > 0 ? er.width / lw : 1,
    sy: lh > 0 ? er.height / lh : 1,
  };
}

/**
 * True when painted ink fits inside the overflow clip edge (padding edge).
 * scrollHeight alone is not enough — Comfortaa ascenders/descenders overflow
 * line boxes and get clipped by overflow:hidden.
 *
 * getBoundingClientRect / getClientRects are transform-scaled; border widths,
 * font-size cushion, and pixel tolerances from computed style are not — convert
 * those into the same coordinate space or fitting drifts under preview scale.
 */
function contentFits(el, content) {
  const cs = getComputedStyle(el);
  const er = el.getBoundingClientRect();
  const { sx, sy } = elementScale(el);

  const borderT = (parseFloat(cs.borderTopWidth) || 0) * sy;
  const borderB = (parseFloat(cs.borderBottomWidth) || 0) * sy;
  const borderL = (parseFloat(cs.borderLeftWidth) || 0) * sx;
  const borderR = (parseFloat(cs.borderRightWidth) || 0) * sx;

  // overflow:hidden clips at the padding edge
  const clipTop = er.top + borderT;
  const clipBottom = er.bottom - borderB;
  const clipH = clipBottom - clipTop;
  const clipW = er.width - borderL - borderR;
  if (clipH < 1 * sy || clipW < 1 * sx) return false;

  // Horizontal wrap overflow (layout px; not affected by transform)
  if (content.scrollWidth > content.clientWidth + 1) return false;

  const fs = parseFloat(cs.fontSize) || 16;
  // Keep glyph ink off the clip edge (Comfortaa needs ~0.08–0.12em)
  const cushion = Math.max(1.5, fs * 0.1) * sy;
  const tolY = 0.5 * sy;
  const tolX = 1 * sx;
  const ink = getInkBounds(content);

  if (ink.bottom - ink.top > clipH - cushion * 2 + tolY) return false;
  // Width-only horizontally: absolute left/right edges are non-monotonic
  // under wrap + text-align (binary search would converge too small).
  if (ink.right - ink.left > clipW + tolX) return false;

  // Vertical edges are stable because we measure with justifyContent:flex-start
  return (
    ink.top >= clipTop + cushion - tolY &&
    ink.bottom <= clipBottom - cushion + tolY
  );
}

function fitFontSize(el, content, max) {
  const prevSize = el.style.fontSize;
  const prevJC = el.style.justifyContent;
  const prevOverflow = el.style.overflow;
  // Measure from the top; keep clipping on so ink checks match final paint
  el.style.justifyContent = 'flex-start';
  el.style.overflow = 'hidden';

  // Descend from max. Wrap changes make fit non-monotonic, so binary search
  // gets stuck below holes and under-scales vs export.
  let size = max;
  el.style.fontSize = `${size}px`;
  if (!contentFits(el, content)) {
    let found = false;
    for (let s = Math.floor(max) - 1; s >= 4; s -= 1) {
      el.style.fontSize = `${s}px`;
      if (contentFits(el, content)) {
        size = s;
        found = true;
        break;
      }
    }
    if (!found) {
      size = 4;
    } else {
      while (size + 0.25 <= max) {
        const trial = Math.round((size + 0.25) * 100) / 100;
        el.style.fontSize = `${trial}px`;
        if (!contentFits(el, content)) break;
        size = trial;
      }
    }
  }

  el.style.fontSize = prevSize;
  el.style.justifyContent = prevJC;
  el.style.overflow = prevOverflow;
  return Math.max(4, size);
}

/**
 * Scales font-size down (never up) so children fit inside this box.
 * When enabled, fills the parent and uses the layout fontSize as a maximum.
 * Alignment (alignX / alignY) is preserved while fitting.
 */
export function FitText({
  enabled = false,
  fontSize = 16,
  alignX = 'center',
  alignY = 'middle',
  className = '',
  style,
  children,
  as: Tag = 'div',
}) {
  const ref = useRef(null);
  const [liveSize, setLiveSize] = useState(fontSize);
  const max = Math.max(4, Number(fontSize) || 16);
  const justifyContent =
    alignY === 'top' ? 'flex-start' : alignY === 'bottom' ? 'flex-end' : 'center';
  const textAlign =
    alignX === 'left' ? 'left' : alignX === 'right' ? 'right' : 'center';

  const remeasure = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    if (!enabled) {
      setLiveSize(max);
      return;
    }
    if (el.clientWidth < 2 || el.clientHeight < 2) {
      setLiveSize(max);
      return;
    }

    const content = el.querySelector(':scope > .fit-text-content') || el;
    setLiveSize(fitFontSize(el, content, max));
  }, [enabled, max]);

  useLayoutEffect(() => {
    remeasure();
  }, [remeasure, children, alignX, alignY, style]);

  useEffect(() => {
    const el = ref.current;
    if (!el || !enabled) return undefined;
    const ro = new ResizeObserver(() => remeasure());
    ro.observe(el);
    if (el.parentElement) ro.observe(el.parentElement);
    return () => ro.disconnect();
  }, [enabled, remeasure]);

  useEffect(() => {
    if (!enabled || !document.fonts?.ready) return undefined;
    let cancelled = false;
    document.fonts.ready.then(() => {
      if (!cancelled) remeasure();
    });
    return () => {
      cancelled = true;
    };
  }, [enabled, remeasure, children]);

  return (
    <Tag
      ref={ref}
      className={className}
      data-fit-text={enabled ? '1' : undefined}
      data-fit-max={max}
      style={{
        ...style,
        fontSize: enabled ? liveSize : max,
        ...(enabled
          ? {
              width: '100%',
              height: '100%',
              boxSizing: 'border-box',
              overflow: 'hidden',
              minWidth: 0,
              minHeight: 0,
              display: 'flex',
              flexDirection: 'column',
              justifyContent,
              alignItems: 'stretch',
            }
          : null),
      }}
    >
      {enabled ? (
        <div
          className="fit-text-content"
          style={{
            width: '100%',
            textAlign,
            // Keep ascenders/descenders inside the content box
            paddingBlock: '0.06em',
            boxSizing: 'content-box',
          }}
        >
          {children}
        </div>
      ) : (
        children
      )}
    </Tag>
  );
}
