import { useEffect, useMemo, useState } from 'react';

function useViewport() {
  const [vp, setVp] = useState({ w: window.innerWidth, h: window.innerHeight });
  useEffect(() => {
    const onResize = () => setVp({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return vp;
}

export function CardModal({ deck, cards, card, onClose, onNavigate }) {
  const { w, h } = useViewport();
  const index = cards.indexOf(card);
  const prev = index > 0 ? cards[index - 1] : null;
  const next = index >= 0 && index < cards.length - 1 ? cards[index + 1] : null;

  useEffect(() => {
    const onKey = e => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowLeft' && prev) onNavigate(prev);
      else if (e.key === 'ArrowRight' && next) onNavigate(next);
    };
    window.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
    };
  }, [prev, next, onClose, onNavigate]);

  const scale = Math.min(1, (h - 96) / deck.height, (w - 32) / deck.width);
  const rendered = useMemo(() => deck.render(card), [deck, card]);

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label={card.name}>
      <div className="modal-body" onClick={e => e.stopPropagation()}>
        <div
          className="modal-card"
          style={{ width: deck.width * scale, height: deck.height * scale }}
        >
          <div
            className="modal-card-scale"
            style={{ width: deck.width, height: deck.height, transform: `scale(${scale})` }}
          >
            {rendered}
          </div>
        </div>
        <div className="modal-bar">
          <button type="button" onClick={() => prev && onNavigate(prev)} disabled={!prev} aria-label="Previous card">
            ←
          </button>
          <span className="modal-pos">
            {index + 1} / {cards.length}
          </span>
          <button type="button" onClick={() => next && onNavigate(next)} disabled={!next} aria-label="Next card">
            →
          </button>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
      </div>
    </div>
  );
}
