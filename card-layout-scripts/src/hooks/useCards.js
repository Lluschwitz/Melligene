import { useCallback, useEffect, useMemo, useState } from 'react';

const DEFAULT_SHEET = '1gGV1za5x7z5gHSS-H3wuz6lzDPnlsy1OMjGMZSeejc4';
const TABS = ['Larvae', 'Quests', 'Bounties', 'Final Feasts', 'Roles'];

export function useCards() {
  const [cards, setCards] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [sheetId, setSheetId] = useState(DEFAULT_SHEET);
  const [tab, setTab] = useState('Larvae');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [edgeCase, setEdgeCase] = useState('');
  const [index, setIndex] = useState(0);
  const [meta, setMeta] = useState(null);

  const fetchCards = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const q = new URLSearchParams({ sheetId, tab });
      const res = await fetch(`/api/cards?${q}`);
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || 'Failed to load cards');
      setCards(data.cards || []);
      setIndex(0);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [sheetId, tab]);

  const sync = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const q = new URLSearchParams({ sheetId, tab });
      const res = await fetch(`/api/sync?${q}`);
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || 'Sync failed');
      setCards(data.cards || []);
      setIndex(0);
      return data;
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [sheetId, tab]);

  useEffect(() => {
    fetch('/api/meta')
      .then(r => r.json())
      .then(d => {
        if (d.ok) {
          setMeta(d);
          if (d.defaultSheetId) setSheetId(d.defaultSheetId);
          if (d.defaultTab) setTab(d.defaultTab);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetchCards();
  }, [fetchCards]);

  const filtered = useMemo(() => {
    let list = cards;
    const q = search.trim().toLowerCase();
    if (q) {
      const exactId = q.replace(/^#/, '');
      const exact = list.filter(c => String(c.id) === exactId);
      if (exact.length) {
        list = exact;
      } else {
        list = list.filter(c => {
          const hay = [
            c.id,
            c.name,
            c.effect,
            c.flavor,
            c.type,
            c.tag1,
            c.tag2,
            c.cost,
            c.requirementIcons,
            c.royalJelly,
          ]
            .join(' ')
            .toLowerCase();
          return hay.includes(q);
        });
      }
    }
    if (typeFilter) {
      list = list.filter(c => (c.type || '') === typeFilter);
    }
    if (edgeCase === 'no-req') {
      list = list.filter(c => !(c.requirementIcons || '').trim());
    } else if (edgeCase === '2-tags') {
      list = list.filter(c => (c.tag1 || '').trim() && (c.tag2 || '').trim());
    } else if (edgeCase === 'has-rj') {
      list = list.filter(c => (c.royalJelly || '').trim());
    } else if (edgeCase === 'long-effect') {
      list = list.filter(c => (c.effect || '').length > 120);
    }
    return list;
  }, [cards, search, typeFilter, edgeCase]);

  // Keep index in range when filter changes
  useEffect(() => {
    if (index >= filtered.length) setIndex(Math.max(0, filtered.length - 1));
  }, [filtered.length, index]);

  const current = filtered[index] || null;

  const jump = useCallback(
    (delta) => {
      setIndex(i => {
        const max = Math.max(filtered.length - 1, 0);
        return Math.min(max, Math.max(0, i + delta));
      });
    },
    [filtered.length]
  );
  const prev = useCallback(() => jump(-1), [jump]);
  const next = useCallback(() => jump(1), [jump]);

  const jumpEdge = (key) => {
    setEdgeCase(key);
    setIndex(0);
  };

  return {
    cards,
    filtered,
    current,
    index,
    setIndex,
    prev,
    next,
    jump,
    loading,
    error,
    sheetId,
    setSheetId,
    tab,
    setTab,
    tabs: meta?.knownTabs || TABS,
    search,
    setSearch,
    typeFilter,
    setTypeFilter,
    edgeCase,
    setEdgeCase,
    jumpEdge,
    sync,
    fetchCards,
    meta,
  };
}
