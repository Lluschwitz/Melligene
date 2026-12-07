import { useCallback, useRef, useState } from 'react';

/**
 * Undo/redo stack for layout objects.
 */
export function useHistory(initial) {
  const [present, setPresent] = useState(() =>
    initial ? structuredClone(initial) : null
  );
  const pastRef = useRef([]);
  const futureRef = useRef([]);
  const [version, setVersion] = useState(0);
  const tick = () => setVersion(v => v + 1);

  const reset = useCallback((value) => {
    pastRef.current = [];
    futureRef.current = [];
    setPresent(structuredClone(value));
    tick();
  }, []);

  /** Commit a new undoable state */
  const push = useCallback((next) => {
    setPresent(prev => {
      if (prev) pastRef.current.push(structuredClone(prev));
      if (pastRef.current.length > 100) pastRef.current.shift();
      futureRef.current = [];
      return structuredClone(next);
    });
    tick();
  }, []);

  /** Update present without touching history (live drag) */
  const replace = useCallback((next) => {
    setPresent(structuredClone(next));
  }, []);

  /** Snapshot current into past once (e.g. drag start) */
  const checkpoint = useCallback(() => {
    setPresent(prev => {
      if (prev) pastRef.current.push(structuredClone(prev));
      if (pastRef.current.length > 100) pastRef.current.shift();
      futureRef.current = [];
      return prev;
    });
    tick();
  }, []);

  const undo = useCallback(() => {
    if (!pastRef.current.length) return;
    const prev = pastRef.current.pop();
    setPresent(cur => {
      if (cur) futureRef.current.push(structuredClone(cur));
      return prev;
    });
    tick();
  }, []);

  const redo = useCallback(() => {
    if (!futureRef.current.length) return;
    const nxt = futureRef.current.pop();
    setPresent(cur => {
      if (cur) pastRef.current.push(structuredClone(cur));
      return nxt;
    });
    tick();
  }, []);

  return {
    present,
    setPresent,
    push,
    replace,
    checkpoint,
    undo,
    redo,
    reset,
    canUndo: pastRef.current.length > 0,
    canRedo: futureRef.current.length > 0,
    version,
  };
}
