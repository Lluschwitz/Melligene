import { memo, useEffect, useMemo, useRef, useState } from 'react';

/**
 * One card in the grid. The card mounts the first time it nears the viewport and then
 * stays mounted; size changes are a CSS variable on the grid, so the slider never
 * re-renders (and re-fits) card text.
 */
export const CardTile = memo(function CardTile({ deck, card, order, hidden, onOpen }) {
  const ref = useRef(null);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    if (seen || hidden || !ref.current) return undefined;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setSeen(true);
          io.disconnect();
        }
      },
      { rootMargin: '600px 0px' }
    );
    io.observe(ref.current);
    return () => io.disconnect();
  }, [seen, hidden]);

  const rendered = useMemo(() => (seen ? deck.render(card) : null), [seen, deck, card]);
  const theme = deck.theme(card);

  return (
    <div
      ref={ref}
      className="card-tile"
      role="button"
      tabIndex={hidden ? -1 : 0}
      aria-label={`${card.name}${card.type ? `, ${card.type}` : ''}. Enlarge`}
      style={{ order, display: hidden ? 'none' : undefined }}
      onClick={() => onOpen(card)}
      onKeyDown={e => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen(card);
        }
      }}
    >
      <div className="card-scale">
        {rendered || <div className="card-placeholder" style={{ background: theme?.background }} />}
      </div>
    </div>
  );
});
