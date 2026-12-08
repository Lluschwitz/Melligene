import { useCallback, useEffect, useRef, useState } from 'react';
import { csvToCards, publicCsvUrl } from '../../../card-layout-scripts/src/lib/sheetData.js';

const LIVE_TIMEOUT_MS = 12000;

async function fetchText(url, { timeout, cache } = {}) {
  const ctrl = new AbortController();
  const timer = timeout ? setTimeout(() => ctrl.abort(), timeout) : null;
  try {
    const res = await fetch(url, { signal: ctrl.signal, cache });
    if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
    return await res.text();
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function errorText(err) {
  if (err?.name === 'AbortError') return 'Google Sheets timed out';
  return String(err?.message || err);
}

const EMPTY = { status: 'loading', cards: [], snapshotAt: null, liveAt: null, error: null };

/**
 * Loads a sheet tab: the build-time snapshot renders first, then the live Google Sheet
 * replaces it. If the live fetch fails the snapshot stays up.
 *
 * status: 'loading' | 'snapshot' | 'live' | 'error'
 */
export function useSheetCards(tab) {
  const [state, setState] = useState(EMPTY);
  const csvRef = useRef(null);
  const reqRef = useRef(0);

  const load = useCallback(async () => {
    const req = ++reqRef.current;
    const stale = () => req !== reqRef.current;
    setState(s => ({ ...s, error: null, refreshing: true }));

    const snapshot = Promise.all([
      fetchText(`./data/${encodeURIComponent(tab)}.csv`, { cache: 'no-cache' }),
      fetchText('./data/snapshot.json', { cache: 'no-cache' })
        .then(t => JSON.parse(t)?.[tab]?.fetchedAt || null)
        .catch(() => null),
    ]).then(([csv, fetchedAt]) => {
      if (stale() || csvRef.current) return;
      csvRef.current = csv;
      setState(s => ({
        ...s,
        status: 'snapshot',
        cards: csvToCards(csv, { tab }),
        snapshotAt: fetchedAt,
      }));
    });

    const live = fetchText(publicCsvUrl(undefined, tab), { timeout: LIVE_TIMEOUT_MS, cache: 'no-store' })
      .then(csv => {
        if (stale()) return;
        const cards = csvToCards(csv, { tab });
        if (!cards.length) throw new Error('sheet returned no cards');
        const unchanged = csvRef.current === csv;
        csvRef.current = csv;
        setState(s => ({
          ...s,
          status: 'live',
          // Keep existing card objects when nothing changed so rendered cards don't re-fit
          cards: unchanged ? s.cards : cards,
          liveAt: new Date().toISOString(),
        }));
      });

    const [snapRes, liveRes] = await Promise.allSettled([snapshot, live]);
    if (stale()) return;
    setState(s => {
      const next = { ...s, refreshing: false };
      if (liveRes.status === 'rejected') {
        const msg = errorText(liveRes.reason);
        if (!s.cards.length) {
          next.status = 'error';
          next.error = `Could not load cards: ${msg}${
            snapRes.status === 'rejected' ? ` / snapshot: ${errorText(snapRes.reason)}` : ''
          }`;
        } else {
          next.error = `Live sheet unavailable (${msg})`;
        }
      }
      return next;
    });
  }, [tab]);

  useEffect(() => {
    csvRef.current = null;
    setState(EMPTY);
    load();
  }, [load]);

  return { ...state, refresh: load };
}
