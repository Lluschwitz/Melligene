import { useCallback, useEffect, useRef, useState } from 'react';
import { DEFAULT_LAYOUT, mergeLayout } from '../lib/defaultLayout.js';
import { useHistory } from './useHistory.js';

/** Layout keys that apply to every card type rather than one type's layout */
const SHARED_KEYS = new Set(['themes', 'pattern', 'iconsDir']);

function applyPartial(layout, partial) {
  const merged = { ...layout };
  for (const key of Object.keys(partial)) {
    const val = partial[key];
    if (
      val &&
      typeof val === 'object' &&
      !Array.isArray(val) &&
      layout[key] &&
      typeof layout[key] === 'object'
    ) {
      merged[key] = { ...layout[key], ...val };
    } else {
      merged[key] = val;
    }
  }
  return merged;
}

export function useLayout() {
  const {
    present,
    push,
    replace,
    checkpoint,
    undo,
    redo,
    reset: historyReset,
    canUndo,
    canRedo,
  } = useHistory(structuredClone(DEFAULT_LAYOUT));

  const [saving, setSaving] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [saveMsg, setSaveMsg] = useState('');
  const draggingRef = useRef(false);
  const layoutRef = useRef(present);

  const layout = present || DEFAULT_LAYOUT;
  layoutRef.current = layout;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/layout');
        const data = await res.json();
        if (cancelled) return;
        if (data.ok && data.layout) {
          historyReset(mergeLayout(data.layout));
        } else {
          historyReset(structuredClone(DEFAULT_LAYOUT));
        }
      } catch {
        if (!cancelled) historyReset(structuredClone(DEFAULT_LAYOUT));
      } finally {
        if (!cancelled) setLoaded(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [historyReset]);

  const updateLayout = useCallback(
    (partial, { live = false } = {}) => {
      const next = applyPartial(layoutRef.current, partial);
      if (live) replace(next);
      else push(next);
    },
    [push, replace]
  );

  /**
   * Like updateLayout, but element / render-order edits go into the layout of one card type
   * (layout.variants[variantKey]). Themes, the plus pattern and iconsDir stay shared.
   * With no variantKey this is just updateLayout (the Larva layout lives at the top level).
   */
  const updateScoped = useCallback(
    (variantKey, partial, opts) => {
      if (!variantKey) return updateLayout(partial, opts);
      const shared = {};
      const own = {};
      for (const [key, val] of Object.entries(partial)) {
        (SHARED_KEYS.has(key) ? shared : own)[key] = val;
      }
      const next = { ...shared };
      if (Object.keys(own).length) {
        const current = layoutRef.current.variants?.[variantKey] || {};
        next.variants = { [variantKey]: { ...current, ...own } };
      }
      return updateLayout(next, opts);
    },
    [updateLayout]
  );

  const beginGesture = useCallback(() => {
    if (!draggingRef.current) {
      draggingRef.current = true;
      checkpoint();
    }
  }, [checkpoint]);

  const endGesture = useCallback(() => {
    draggingRef.current = false;
  }, []);

  const save = useCallback(async () => {
    setSaving(true);
    setSaveMsg('');
    try {
      const res = await fetch('/api/layout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(layoutRef.current),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || 'Save failed');
      setSaveMsg('Saved');
      setTimeout(() => setSaveMsg(''), 2000);
    } catch (err) {
      setSaveMsg(err.message);
    } finally {
      setSaving(false);
    }
  }, []);

  const reset = useCallback(() => {
    push(structuredClone(DEFAULT_LAYOUT));
  }, [push]);

  return {
    layout,
    loaded,
    updateLayout,
    updateScoped,
    beginGesture,
    endGesture,
    save,
    saving,
    saveMsg,
    reset,
    undo,
    redo,
    canUndo,
    canRedo,
    setLayoutDirect: historyReset,
  };
}
