import { useCallback, useEffect, useMemo, useState } from 'react';
import { DECKS } from './cardTypes/index.js';
import { CardModal } from './components/CardModal.jsx';
import { CardTile } from './components/CardTile.jsx';
import { FilterPanel } from './components/FilterPanel.jsx';
import { useSheetCards } from './hooks/useSheetCards.js';
import {
  activeFilterCount,
  applyFilters,
  defaultState,
  filterOptions,
  stateFromUrl,
  stateToUrl,
} from './lib/filtering.js';

const SCALE_KEY = 'melligene-card-scale';
const MIN_SCALE = 0.18;
const MAX_SCALE = 0.6;

function initialDeck() {
  const id = new URLSearchParams(window.location.search).get('deck');
  return DECKS.find(d => d.id === id) || DECKS[0];
}

function initialScale() {
  const saved = Number(localStorage.getItem(SCALE_KEY));
  if (saved >= MIN_SCALE && saved <= MAX_SCALE) return saved;
  return window.innerWidth < 600 ? 0.22 : 0.3;
}

function isEmbedded() {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

function timeAgo(iso) {
  if (!iso) return '';
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 48) return `${hrs} h ago`;
  return new Date(iso).toLocaleDateString();
}

function DataStatus({ data }) {
  const { status, snapshotAt, error, refreshing, refresh } = data;
  const label =
    status === 'live'
      ? 'Live from Google Sheet'
      : status === 'snapshot'
        ? `Snapshot${snapshotAt ? ` from ${timeAgo(snapshotAt)}` : ''}`
        : status === 'error'
          ? 'Could not load cards'
          : 'Loading…';
  return (
    <div className={`status status--${status}`} title={error || undefined}>
      <span className="status-dot" />
      <span className="status-label">{refreshing && status !== 'loading' ? 'Refreshing…' : label}</span>
      <button type="button" className="icon-btn" onClick={refresh} disabled={refreshing} aria-label="Reload cards from the sheet">
        ↻
      </button>
    </div>
  );
}

export default function App() {
  const [deck, setDeck] = useState(initialDeck);
  const [state, setState] = useState(() => stateFromUrl(deck));
  const [scale, setScale] = useState(initialScale);
  const [openKey, setOpenKey] = useState(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const embedded = useMemo(isEmbedded, []);
  const data = useSheetCards(deck.tab);

  useEffect(() => {
    window.history.replaceState(null, '', stateToUrl(deck, state, DECKS.length > 1 ? deck.id : null));
  }, [deck, state]);

  useEffect(() => {
    localStorage.setItem(SCALE_KEY, String(scale));
  }, [scale]);

  const filtered = useMemo(() => applyFilters(deck, data.cards, state), [deck, data.cards, state]);
  const positions = useMemo(() => new Map(filtered.map((c, i) => [c, i])), [filtered]);
  const options = useMemo(() => filterOptions(deck, data.cards, state), [deck, data.cards, state]);
  const activeCount = activeFilterCount(deck, state);
  const openCard = openKey == null ? null : filtered.find(c => deck.getKey(c) === openKey) || null;

  const setFilter = useCallback(
    (key, value) => setState(s => ({ ...s, f: { ...s.f, [key]: value } })),
    []
  );
  const clearAll = useCallback(() => setState(s => ({ ...defaultState(deck), sort: s.sort, dir: s.dir })), [deck]);
  const openTile = useCallback(card => setOpenKey(deck.getKey(card)), [deck]);
  const closeModal = useCallback(() => setOpenKey(null), []);

  const switchDeck = d => {
    setDeck(d);
    setState(defaultState(d));
    setOpenKey(null);
  };

  return (
    <div className={`app ${embedded ? 'app--embedded' : ''}`}>
      <header className="topbar">
        <div className="brand">
          <img src="./icons/Bee.png" alt="" className="brand-icon" />
          <h1>Melligene Cards</h1>
        </div>
        {DECKS.length > 1 && (
          <nav className="deck-tabs" aria-label="Card type">
            {DECKS.map(d => (
              <button
                key={d.id}
                type="button"
                className={d.id === deck.id ? 'on' : ''}
                onClick={() => switchDeck(d)}
              >
                {d.label}
              </button>
            ))}
          </nav>
        )}
        <div className="topbar-right">
          <DataStatus data={data} />
          {embedded && (
            <a className="open-full" href={window.location.href} target="_blank" rel="noreferrer">
              Open full page ↗
            </a>
          )}
        </div>
      </header>

      <div className="toolbar">
        <input
          type="search"
          className="search"
          placeholder={`Search ${deck.label.toLowerCase()}… (name, effect, #id)`}
          value={state.q}
          onChange={e => setState(s => ({ ...s, q: e.target.value }))}
        />
        <button
          type="button"
          className={`filters-toggle ${filtersOpen ? 'on' : ''}`}
          onClick={() => setFiltersOpen(o => !o)}
          aria-expanded={filtersOpen}
        >
          Filters{activeCount ? ` (${activeCount})` : ''}
        </button>
        <label className="sort">
          <span>Sort</span>
          <select value={state.sort} onChange={e => setState(s => ({ ...s, sort: e.target.value }))}>
            {deck.sorts.map(s => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setState(s => ({ ...s, dir: s.dir === 'asc' ? 'desc' : 'asc' }))}
            aria-label={state.dir === 'asc' ? 'Sorted ascending' : 'Sorted descending'}
            title={state.dir === 'asc' ? 'Ascending' : 'Descending'}
          >
            {state.dir === 'asc' ? '↑' : '↓'}
          </button>
        </label>
        <label className="size">
          <span>Size</span>
          <input
            type="range"
            min={MIN_SCALE}
            max={MAX_SCALE}
            step={0.01}
            value={scale}
            onChange={e => setScale(Number(e.target.value))}
          />
        </label>
        <span className="count">
          {filtered.length} of {data.cards.length}
        </span>
      </div>

      <div className="main">
        <aside className={`sidebar ${filtersOpen ? 'open' : ''}`}>
          <FilterPanel
            deck={deck}
            options={options}
            state={state}
            setFilter={setFilter}
            onClear={clearAll}
            activeCount={activeCount}
          />
        </aside>

        <main className="content">
          {data.status === 'error' && <p className="notice notice--error">{data.error}</p>}
          {data.status === 'loading' && <p className="notice">Loading cards…</p>}
          {data.cards.length > 0 && !filtered.length && (
            <p className="notice">
              No cards match these filters.{' '}
              <button type="button" className="link-btn" onClick={clearAll}>
                Clear filters
              </button>
            </p>
          )}
          <div
            className="card-grid"
            style={{
              '--s': scale,
              '--card-w': `${deck.width}px`,
              '--card-h': `${deck.height}px`,
              '--card-r': `${deck.layout.canvas.borderRadius}px`,
            }}
          >
            {data.cards.map(card => {
              const pos = positions.get(card);
              return (
                <CardTile
                  key={deck.getKey(card)}
                  deck={deck}
                  card={card}
                  order={pos ?? 0}
                  hidden={pos == null}
                  onOpen={openTile}
                />
              );
            })}
          </div>
        </main>
      </div>

      {openCard && (
        <CardModal
          deck={deck}
          cards={filtered}
          card={openCard}
          onClose={closeModal}
          onNavigate={openTile}
        />
      )}
    </div>
  );
}
