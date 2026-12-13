import { useCallback, useEffect, useMemo, useState } from 'react';
import { Toolbar } from './components/Toolbar.jsx';
import { CardCanvas } from './components/CardCanvas.jsx';
import { Inspector } from './components/Inspector.jsx';
import { ExportModal } from './components/ExportModal.jsx';
import { useCards } from './hooks/useCards.js';
import { useLayout } from './hooks/useLayout.js';
import { resolveLayout } from './lib/defaultLayout.js';
import './App.css';

export default function App() {
  const cards = useCards();
  const layoutApi = useLayout();
  const [selectedId, setSelectedId] = useState(null);

  // Quest / Bounty / Final Feast / Role cards are laid out separately from the Larva cards:
  // the canvas + inspector edit the layout that belongs to the card being shown.
  const currentType = cards.current?.type;
  const activeLayout = useMemo(
    () => resolveLayout(layoutApi.layout, currentType),
    [layoutApi.layout, currentType]
  );
  const variantKey = activeLayout?.variant || null;
  const { updateScoped } = layoutApi;
  const onActiveLayoutChange = useCallback(
    (partial, opts) => updateScoped(variantKey, partial, opts),
    [updateScoped, variantKey]
  );

  // Selected element may not exist on the next card type's layout
  useEffect(() => {
    if (selectedId && activeLayout && !activeLayout[selectedId]) setSelectedId(null);
  }, [activeLayout, selectedId]);
  const [exportOpen, setExportOpen] = useState(false);
  const [inspectorWidth, setInspectorWidth] = useState(() => {
    const saved = Number(localStorage.getItem('cardDesigner.inspectorWidth'));
    return Number.isFinite(saved) && saved >= 240 ? Math.min(640, saved) : 320;
  });

  const onInspectorResize = (w) => {
    setInspectorWidth(w);
    try {
      localStorage.setItem('cardDesigner.inspectorWidth', String(w));
    } catch {
      /* ignore */
    }
  };

  const onIconsDirChange = async (dir) => {
    layoutApi.updateLayout({ iconsDir: dir }, { live: false });
    try {
      await fetch('/api/layout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...layoutApi.layout, iconsDir: dir }),
      });
    } catch {
      /* ignore */
    }
  };

  const { undo, redo, save } = layoutApi;
  const { jump } = cards;

  // Ctrl+Z / Ctrl+Shift+Z / Ctrl+Y / Ctrl+S
  useEffect(() => {
    const onKey = (e) => {
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const mod = e.ctrlKey || e.metaKey;
      if (!mod) return;
      const key = e.key.toLowerCase();
      if (key === 'z' && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if ((key === 'z' && e.shiftKey) || key === 'y') {
        e.preventDefault();
        redo();
      } else if (key === 's') {
        e.preventDefault();
        save();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [undo, redo, save]);

  // Wheel over preview: next/prev card; Shift+wheel jumps ±10
  useEffect(() => {
    const pane = document.querySelector('.canvas-pane');
    if (!pane) return undefined;
    const onWheel = (e) => {
      e.preventDefault();
      const step = e.shiftKey ? 10 : 1;
      if (e.deltaY > 0) jump(step);
      else if (e.deltaY < 0) jump(-step);
    };
    pane.addEventListener('wheel', onWheel, { passive: false });
    return () => pane.removeEventListener('wheel', onWheel);
  }, [jump]);

  return (
    <div className="app">
      <Toolbar
        sheetId={cards.sheetId}
        onSheetIdChange={cards.setSheetId}
        tab={cards.tab}
        tabs={cards.tabs}
        onTabChange={cards.setTab}
        search={cards.search}
        onSearchChange={cards.setSearch}
        typeFilter={cards.typeFilter}
        onTypeFilterChange={cards.setTypeFilter}
        edgeCase={cards.edgeCase}
        onEdgeCase={cards.jumpEdge}
        onSync={() => cards.sync().catch(() => {})}
        onSave={layoutApi.save}
        saving={layoutApi.saving}
        saveMsg={layoutApi.saveMsg}
        onUndo={layoutApi.undo}
        onRedo={layoutApi.redo}
        canUndo={layoutApi.canUndo}
        canRedo={layoutApi.canRedo}
        onReset={layoutApi.reset}
        onExport={() => setExportOpen(true)}
        index={cards.index}
        total={cards.filtered.length}
        onPrev={cards.prev}
        onNext={cards.next}
        loading={cards.loading}
        error={cards.error}
      />

      <div className="app-main" style={{ gridTemplateColumns: `1fr ${inspectorWidth}px` }}>
        <div
          className="canvas-pane"
          onMouseDown={e => {
            // Empty space outside the card deselects
            if (e.target === e.currentTarget || e.target.classList?.contains('canvas-meta')) {
              setSelectedId(null);
            }
          }}
        >
          {layoutApi.loaded && cards.current ? (
            <CardCanvas
              card={cards.current}
              layout={activeLayout}
              onLayoutChange={onActiveLayoutChange}
              onGestureStart={layoutApi.beginGesture}
              onGestureEnd={layoutApi.endGesture}
              selectedId={selectedId}
              onSelect={setSelectedId}
              scale={0.72}
            />
          ) : (
            <div className="canvas-empty">
              {cards.loading || !layoutApi.loaded ? 'Loading…' : 'No cards match filters'}
            </div>
          )}
          {cards.current && (
            <div className="canvas-meta">
              #{cards.current.id} · {cards.current.type} · {cards.current.name || '(unnamed)'}
            </div>
          )}
        </div>

        <Inspector
          layout={activeLayout}
          tab={cards.tab}
          selectedId={selectedId}
          onChange={partial => onActiveLayoutChange(partial)}
          onIconsDirChange={onIconsDirChange}
          width={inspectorWidth}
          onResizeWidth={onInspectorResize}
        />
      </div>

      <ExportModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        sheetId={cards.sheetId}
        tab={cards.tab}
        layout={layoutApi.layout}
        landscape={(activeLayout?.canvas?.width || 0) > (activeLayout?.canvas?.height || 0)}
        currentCard={cards.current}
      />
    </div>
  );
}
