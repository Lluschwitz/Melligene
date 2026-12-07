/**
 * Generic filter engine driven by a deck's `filters` / `sorts` descriptors.
 *
 * Filter state shape:
 *   { q: string, sort: string, dir: 'asc'|'desc', f: { [key]: string[] | {min,max} | string } }
 */

export function defaultState(deck) {
  return { q: '', sort: deck.sorts[0]?.value || '', dir: 'asc', f: {} };
}

function chipValues(filter, card) {
  return filter.values(card).map(v => String(v ?? '').trim()).filter(Boolean);
}

function isActive(filter, value) {
  if (value == null) return false;
  if (filter.kind === 'chips') return value.length > 0;
  if (filter.kind === 'range') return value.min != null || value.max != null;
  return value !== '';
}

export function activeFilterCount(deck, state) {
  return deck.filters.filter(f => isActive(f, state.f[f.key])).length + (state.q.trim() ? 1 : 0);
}

function matchesFilter(filter, value, card) {
  if (!isActive(filter, value)) return true;
  if (filter.kind === 'chips') {
    const vals = chipValues(filter, card);
    return value.some(v => vals.includes(v));
  }
  if (filter.kind === 'range') {
    const n = filter.value(card);
    if (n == null) return false;
    if (value.min != null && n < value.min) return false;
    if (value.max != null && n > value.max) return false;
    return true;
  }
  const opt = filter.options.find(o => o.value === value);
  return opt ? opt.test(card) : true;
}

function matchesSearch(deck, card, q) {
  if (!q) return true;
  const exactId = q.replace(/^#/, '');
  if (/^\d+$/.test(exactId) && q.startsWith('#')) return String(card.id) === exactId;
  return q
    .split(/\s+/)
    .every(word => deck.searchText(card).includes(word));
}

function matchesAll(deck, card, state, skipKey) {
  if (!matchesSearch(deck, card, state.q.trim().toLowerCase())) return false;
  return deck.filters.every(f => f.key === skipKey || matchesFilter(f, state.f[f.key], card));
}

export function applyFilters(deck, cards, state) {
  const list = cards.filter(c => matchesAll(deck, c, state));
  const sort = deck.sorts.find(s => s.value === state.sort) || deck.sorts[0];
  const idSort = deck.sorts[0];
  const sign = state.dir === 'desc' ? -1 : 1;
  return list.sort((a, b) => {
    const primary = sort ? sort.compare(a, b) : 0;
    if (primary && Number.isFinite(primary)) return sign * primary;
    return idSort ? idSort.compare(a, b) : 0;
  });
}

/**
 * Options for each filter, with faceted counts (how many cards would match if this
 * option were selected, given every *other* active filter).
 */
export function filterOptions(deck, cards, state) {
  const out = {};
  for (const filter of deck.filters) {
    const pool = cards.filter(c => matchesAll(deck, c, state, filter.key));
    if (filter.kind === 'chips') {
      const all = new Set(cards.flatMap(c => chipValues(filter, c)));
      const counts = {};
      for (const c of pool) for (const v of new Set(chipValues(filter, c))) counts[v] = (counts[v] || 0) + 1;
      const order = filter.order || [];
      out[filter.key] = [...all]
        .sort((a, b) => {
          const ia = order.indexOf(a);
          const ib = order.indexOf(b);
          if (ia !== -1 || ib !== -1) return (ia === -1 ? Infinity : ia) - (ib === -1 ? Infinity : ib);
          return a.localeCompare(b, undefined, { numeric: true });
        })
        .map(value => ({ value, count: counts[value] || 0 }));
    } else if (filter.kind === 'range') {
      const nums = cards.map(filter.value).filter(n => n != null);
      out[filter.key] = { min: Math.min(...nums), max: Math.max(...nums) };
    } else {
      out[filter.key] = filter.options.map(o => ({ ...o, count: pool.filter(o.test).length }));
    }
  }
  return out;
}

/* ---------- URL query string <-> state (shareable filtered views) ---------- */

export function stateFromUrl(deck, search = window.location.search) {
  const p = new URLSearchParams(search);
  const state = defaultState(deck);
  state.q = p.get('q') || '';
  if (deck.sorts.some(s => s.value === p.get('sort'))) state.sort = p.get('sort');
  if (p.get('dir') === 'desc') state.dir = 'desc';
  for (const f of deck.filters) {
    if (f.kind === 'chips') {
      const vals = p.getAll(f.key).filter(Boolean);
      if (vals.length) state.f[f.key] = vals;
    } else if (f.kind === 'range') {
      const num = k => (p.has(k) && p.get(k) !== '' && Number.isFinite(Number(p.get(k))) ? Number(p.get(k)) : null);
      const min = num(`${f.key}_min`);
      const max = num(`${f.key}_max`);
      if (min != null || max != null) state.f[f.key] = { min, max };
    } else if (f.options.some(o => o.value === p.get(f.key))) {
      state.f[f.key] = p.get(f.key);
    }
  }
  return state;
}

export function stateToUrl(deck, state, deckId) {
  const p = new URLSearchParams();
  if (deckId) p.set('deck', deckId);
  if (state.q.trim()) p.set('q', state.q.trim());
  if (state.sort && state.sort !== deck.sorts[0]?.value) p.set('sort', state.sort);
  if (state.dir === 'desc') p.set('dir', 'desc');
  for (const f of deck.filters) {
    const v = state.f[f.key];
    if (!isActive(f, v)) continue;
    if (f.kind === 'chips') v.forEach(x => p.append(f.key, x));
    else if (f.kind === 'range') {
      if (v.min != null) p.set(`${f.key}_min`, v.min);
      if (v.max != null) p.set(`${f.key}_max`, v.max);
    } else p.set(f.key, v);
  }
  const qs = p.toString();
  return `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`;
}
