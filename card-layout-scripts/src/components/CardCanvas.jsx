import { useCallback, useEffect, useRef, useState } from 'react';
import { Card } from './Card.jsx';
import {
  CENTERED_ELEMENTS,
  LEFT_EDGE_ELEMENTS,
  RESIZABLE_ELEMENTS,
  RIGHT_ANCHORED_ELEMENTS,
} from '../lib/defaultLayout.js';

const SNAP = 6;

function getSection(layout, id) {
  return layout?.[id] || null;
}

function boxFor(layout, id, canvasW, scale, canvasEl) {
  const el = getSection(layout, id);
  if (!el) return null;

  // Prefer live DOM size (needed for fitWidth hug-content boxes)
  if (canvasEl) {
    const node = canvasEl.querySelector(`[data-element="${id}"]`);
    if (node) {
      const crect = canvasEl.getBoundingClientRect();
      const rect = node.getBoundingClientRect();
      return {
        left: (rect.left - crect.left) / scale,
        top: (rect.top - crect.top) / scale,
        w: rect.width / scale,
        h: rect.height / scale,
      };
    }
  }

  const w = el.width || el.size || 100;
  const h = el.height || el.size || 40;
  let left;
  let top = el.y || 0;

  if (id === 'typeBadge') {
    const size = el.size || el.width || 110;
    left = canvasW / 2 - size / 2 + (el.x || 0);
    top = el.y || 0;
    return { left, top, w: size, h: size };
  }

  if (CENTERED_ELEMENTS.has(id)) {
    left = canvasW / 2 - w / 2 + (el.x || 0);
  } else if (RIGHT_ANCHORED_ELEMENTS.has(id)) {
    left = canvasW - (el.x || 0) - w;
  } else {
    left = el.x || 0;
  }
  return { left, top, w, h };
}

export function CardCanvas({
  card,
  layout,
  onLayoutChange,
  onGestureStart,
  onGestureEnd,
  selectedId,
  onSelect,
  scale = 0.72,
}) {
  const rootRef = useRef(null);
  const dragRef = useRef(null);
  const [guides, setGuides] = useState({ v: false, h: false });
  const [, setTick] = useState(0); // force handle reposition after fitWidth layout

  const canvasW = layout?.canvas?.width || 750;
  const canvasH = layout?.canvas?.height || 1050;

  const commitPartial = useCallback(
    (partial, live = true) => {
      if (!onLayoutChange) return;
      onLayoutChange(partial, { live });
    },
    [onLayoutChange]
  );

  const endDrag = useCallback(() => {
    if (dragRef.current?.gestured) onGestureEnd?.();
    dragRef.current = null;
    setGuides({ v: false, h: false });
  }, [onGestureEnd]);

  const nudge = useCallback(
    (dx, dy) => {
      const section = getSection(layout, selectedId);
      if (!selectedId || !section) return;
      commitPartial(
        {
          [selectedId]: {
            ...section,
            x: (section.x || 0) + dx,
            y: (section.y || 0) + dy,
          },
        },
        false
      );
    },
    [selectedId, layout, commitPartial]
  );

  useEffect(() => {
    const onKey = (e) => {
      if (!selectedId) return;
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const map = {
        ArrowLeft: [-1, 0],
        ArrowRight: [1, 0],
        ArrowUp: [0, -1],
        ArrowDown: [0, 1],
      };
      const delta = map[e.key];
      if (!delta) return;
      e.preventDefault();
      nudge(delta[0], delta[1]);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedId, nudge]);

  // Global pointer listeners so resize/rotate/move ends even outside the card
  useEffect(() => {
    const onMove = (e) => {
      const d = dragRef.current;
      if (!d) return;
      const dx = (e.clientX - d.startX) / scale;
      const dy = (e.clientY - d.startY) / scale;
      if (!d.gestured && (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5)) {
        d.gestured = true;
        onGestureStart?.();
      }
      if (!d.gestured) return;

      const section = getSection(layout, d.id);
      if (!section) return;

      if (d.mode === 'move') {
        let adx = dx;
        let ady = dy;
        if (e.shiftKey) {
          if (Math.abs(dx) >= Math.abs(dy)) ady = 0;
          else adx = 0;
        }
        // Right-anchored: x is inset from right, so screen +x decreases inset
        let nx = RIGHT_ANCHORED_ELEMENTS.has(d.id)
          ? (d.start.x || 0) - adx
          : (d.start.x || 0) + adx;
        let ny = (d.start.y || 0) + ady;
        let gv = false;
        let gh = false;
        // Left-edge tabs stay flush to the left side of the card
        if (LEFT_EDGE_ELEMENTS.has(d.id)) {
          nx = 0;
          adx = 0;
        }
        if (CENTERED_ELEMENTS.has(d.id) && Math.abs(nx) <= SNAP) {
          nx = 0;
          gv = true;
        }
        if (
          Math.abs(ny) <= SNAP &&
          (d.id === 'requirement' ||
            d.id === 'cost' ||
            d.id === 'pennant1' ||
            d.id === 'pennant2' ||
            d.id === 'name' ||
            d.id === 'playerCount' ||
            d.id === 'cardId')
        ) {
          ny = 0;
          gh = true;
        }
        setGuides({ v: gv, h: gh });
        commitPartial({
          [d.id]: { ...section, x: Math.round(nx), y: Math.round(ny) },
        });
        return;
      }

      if (d.mode === 'rotate') {
        const box = boxFor(layout, d.id, canvasW, scale, rootRef.current);
        if (!box || !rootRef.current) return;
        const crect = rootRef.current.getBoundingClientRect();
        const centerX = crect.left + (box.left + box.w / 2) * scale;
        const centerY = crect.top + (box.top + box.h / 2) * scale;
        const angle = (Math.atan2(e.clientY - centerY, e.clientX - centerX) * 180) / Math.PI;
        let rot = Math.round(angle + 90);
        if (d.id === 'hexagon') {
          const r = ((rot % 180) + 180) % 180;
          rot = r < 45 || r >= 135 ? 0 : 90;
        } else if (e.shiftKey) {
          rot = Math.round(rot / 15) * 15;
        }
        commitPartial({ [d.id]: { ...section, rotation: rot } });
        return;
      }

      if (d.mode === 'resize') {
        let newW = d.start.width;
        let newH = d.start.height;
        let newX = d.start.x || 0;
        let newY = d.start.y || 0;
        const h = d.handle || 'se';
        const minW = 40;
        const minH = 24;

        if (RIGHT_ANCHORED_ELEMENTS.has(d.id)) {
          // x = inset from right; keep the opposite edge stable
          if (h.includes('e')) {
            newW = d.start.width + dx;
            newX = (d.start.x || 0) - dx;
          }
          if (h.includes('w')) {
            newW = d.start.width - dx;
          }
        } else {
          if (h.includes('e')) newW = d.start.width + dx;
          if (h.includes('w')) {
            newW = d.start.width - dx;
            // Left-edge tabs stay flush; don't shift X when dragging the west handle
            if (!CENTERED_ELEMENTS.has(d.id) && !LEFT_EDGE_ELEMENTS.has(d.id)) {
              newX = (d.start.x || 0) + dx;
            }
          }
        }
        if (h.includes('s')) newH = d.start.height + dy;
        if (h.includes('n')) {
          newH = d.start.height - dy;
          newY = (d.start.y || 0) + dy;
        }

        if (e.shiftKey && d.aspect) {
          if (h === 'e' || h === 'w') newH = newW / d.aspect;
          else if (h === 's' || h === 'n') newW = newH * d.aspect;
          else {
            if (Math.abs(dx) >= Math.abs(dy)) newH = newW / d.aspect;
            else newW = newH * d.aspect;
            if (h.includes('n')) newY = (d.start.y || 0) + (d.start.height - newH);
            if (h.includes('w') && !CENTERED_ELEMENTS.has(d.id) && !RIGHT_ANCHORED_ELEMENTS.has(d.id)) {
              newX = (d.start.x || 0) + (d.start.width - newW);
            }
            if (h.includes('e') && RIGHT_ANCHORED_ELEMENTS.has(d.id)) {
              newX = (d.start.x || 0) - (newW - d.start.width);
            }
          }
        }

        newW = Math.max(minW, Math.round(newW));
        newH = Math.max(minH, Math.round(newH));

        const next = {
          ...section,
          x: Math.round(newX),
          y: Math.round(newY),
          width: newW,
          height: newH,
          fitWidth: false, // manual resize disables hug-content
        };
        if (d.id === 'typeBadge') {
          next.size = newW;
          next.width = newW;
          next.height = newW;
        }
        commitPartial({ [d.id]: next });
      }
    };

    const onUp = () => {
      if (!dragRef.current) return;
      endDrag();
      // Refresh handle positions after fitWidth / resize settle
      requestAnimationFrame(() => setTick(t => t + 1));
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [layout, scale, canvasW, commitPartial, onGestureStart, endDrag]);

  // Reposition handles after card content paints (fitWidth)
  useEffect(() => {
    const id = requestAnimationFrame(() => setTick(t => t + 1));
    return () => cancelAnimationFrame(id);
  }, [card, layout, selectedId, scale]);

  const onPointerDown = (e) => {
    if (!layout || e.button !== 0) return;
    if (e.target.closest?.('[data-handle]')) return;
    const el = e.target.closest?.('[data-element]');
    if (!el) {
      onSelect?.(null);
      return;
    }
    const id = el.getAttribute('data-element');
    onSelect?.(id);
    const section = getSection(layout, id);
    if (!section) return;

    dragRef.current = {
      id,
      startX: e.clientX,
      startY: e.clientY,
      start: { ...section },
      mode: 'move',
      handle: null,
      gestured: false,
    };
  };

  const onHandleDown = (e, id, handle, mode) => {
    e.stopPropagation();
    e.preventDefault();
    onSelect?.(id);
    const section = getSection(layout, id);
    if (!section) return;
    const box = boxFor(layout, id, canvasW, scale, rootRef.current);
    dragRef.current = {
      id,
      startX: e.clientX,
      startY: e.clientY,
      start: {
        ...section,
        width: box?.w || section.width || section.size || 100,
        height: box?.h || section.height || section.size || 40,
        size: section.size || section.width,
      },
      mode,
      handle,
      gestured: false,
      aspect: (box?.w || section.width || 1) / Math.max(1, box?.h || section.height || 1),
    };
    // Capture on the handle so we keep receiving events until release
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  if (!layout || !card) {
    return <div className="card-canvas empty">No card</div>;
  }

  const handles = [];
  if (selectedId && RESIZABLE_ELEMENTS.has(selectedId)) {
    ['nw', 'ne', 'sw', 'se'].forEach(h => handles.push({ id: selectedId, handle: h, mode: 'resize' }));
    handles.push({ id: selectedId, handle: 'rotate', mode: 'rotate' });
  }

  const handlePos = (id, handle, mode) => {
    const box = boxFor(layout, id, canvasW, scale, rootRef.current);
    if (!box) return { display: 'none' };
    const s = scale;
    const left = box.left * s;
    const top = box.top * s;
    const w = box.w * s;
    const h = box.h * s;
    const base = {
      position: 'absolute',
      width: 12,
      height: 12,
      background: mode === 'rotate' ? '#dd6b20' : '#2b6cb0',
      border: '2px solid #fff',
      borderRadius: mode === 'rotate' ? '50%' : 2,
      zIndex: 30,
      pointerEvents: 'auto',
      touchAction: 'none',
    };
    if (mode === 'rotate') {
      return {
        ...base,
        left: left + w / 2 - 6,
        top: top - 28,
        cursor: 'grab',
        width: 14,
        height: 14,
      };
    }
    const map = {
      nw: { left: left - 6, top: top - 6, cursor: 'nwse-resize' },
      ne: { left: left + w - 6, top: top - 6, cursor: 'nesw-resize' },
      sw: { left: left - 6, top: top + h - 6, cursor: 'nesw-resize' },
      se: { left: left + w - 6, top: top + h - 6, cursor: 'nwse-resize' },
    };
    return { ...base, ...map[handle] };
  };

  return (
    <div
      ref={rootRef}
      className="card-canvas"
      style={{
        width: canvasW * scale,
        height: canvasH * scale,
        position: 'relative',
        margin: '0 auto',
      }}
      onPointerDown={onPointerDown}
    >
      <Card
        card={card}
        layout={layout}
        scale={scale}
        selectedId={selectedId}
        onSelect={onSelect}
        editable
      />
      {guides.v && (
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: 0,
            bottom: 0,
            width: 1,
            background: 'rgba(43,108,176,0.7)',
            pointerEvents: 'none',
            zIndex: 40,
            transform: 'translateX(-50%)',
          }}
        />
      )}
      {guides.h && (
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: 1,
            background: 'rgba(43,108,176,0.7)',
            pointerEvents: 'none',
            zIndex: 40,
          }}
        />
      )}
      {handles.map(({ id, handle, mode }) => (
        <div
          key={`${id}-${handle}-${mode}`}
          data-handle={handle}
          style={handlePos(id, handle, mode)}
          onPointerDown={e => onHandleDown(e, id, handle, mode)}
          title={mode === 'rotate' ? 'Drag to rotate (Shift = 15° snap)' : 'Resize (Shift = lock aspect)'}
        />
      ))}
    </div>
  );
}
