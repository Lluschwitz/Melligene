import { useEffect, useRef, useState } from 'react';
import { ALL_ICON_FILES } from '../lib/icons.js';
import {
  DEFAULT_DROP_SHADOW,
  DEFAULT_LAYER_ORDER,
  DEFAULT_PATTERN,
  ELEMENT_LABELS,
  TEXT_ELEMENTS,
  anchorOf,
  isEdgeLocked,
} from '../lib/defaultLayout.js';

const PENNANT_ELEMENTS = new Set(['pennant1', 'pennant2']);

function Num({ label, value, onChange, min, max, step = 1 }) {
  const sliderRef = useRef(null);
  const valueRef = useRef(value);
  const onChangeRef = useRef(onChange);
  valueRef.current = value;
  onChangeRef.current = onChange;

  // Native non-passive wheel (slider only) so preventDefault actually stops the panel scroll
  useEffect(() => {
    const el = sliderRef.current;
    if (!el) return undefined;
    const onWheel = (e) => {
      e.preventDefault();
      e.stopPropagation();
      const dir = e.deltaY < 0 ? 1 : -1;
      const next = Number(valueRef.current ?? 0) + dir * step;
      const lo = min ?? -Infinity;
      const hi = max ?? Infinity;
      const clamped = Math.min(hi, Math.max(lo, next));
      const decimals = String(step).includes('.') ? String(step).split('.')[1].length : 0;
      onChangeRef.current(Number(clamped.toFixed(decimals)));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [min, max, step]);

  return (
    <label className="insp-num">
      <span>{label}</span>
      <input
        ref={sliderRef}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value ?? 0}
        onChange={e => onChange(Number(e.target.value))}
      />
      <input
        type="number"
        min={min}
        max={max}
        step={step}
        value={value ?? 0}
        onChange={e => onChange(Number(e.target.value))}
      />
    </label>
  );
}

function Color({ label, value, onChange }) {
  return (
    <label className="insp-color">
      <span>{label}</span>
      <input type="color" value={value || '#000000'} onChange={e => onChange(e.target.value)} />
      <input type="text" value={value || ''} onChange={e => onChange(e.target.value)} />
    </label>
  );
}

function Section({ title, open, onToggle, children }) {
  return (
    <section className="insp-block">
      <button type="button" className="insp-drawer-toggle" onClick={onToggle}>
        {open ? '▾' : '▸'} {title}
      </button>
      {open && children}
    </section>
  );
}

function DropShadowEditor({ value, onChange }) {
  const ds = { ...DEFAULT_DROP_SHADOW, ...(value || {}) };
  const [open, setOpen] = useState(!!ds.enabled);
  const patch = (key, v) => onChange({ ...ds, [key]: v });

  return (
    <div className="insp-shadow">
      <label className="insp-check">
        <input
          type="checkbox"
          checked={!!ds.enabled}
          onChange={e => {
            patch('enabled', e.target.checked);
            if (e.target.checked) setOpen(true);
          }}
        />
        Drop shadow
      </label>
      {ds.enabled && (
        <>
          <button type="button" className="insp-subtoggle" onClick={() => setOpen(o => !o)}>
            {open ? '▾' : '▸'} Shadow settings
          </button>
          {open && (
            <div className="insp-shadow-fields">
              <Color label="Color" value={ds.color} onChange={v => patch('color', v)} />
              <Num label="Opacity" value={ds.opacity} min={0} max={1} step={0.01} onChange={v => patch('opacity', v)} />
              <Num label="Angle °" value={ds.angle} min={0} max={360} step={1} onChange={v => patch('angle', v)} />
              <Num label="Distance" value={ds.distance} min={0} max={40} step={0.5} onChange={v => patch('distance', v)} />
              <Num label="Blur" value={ds.blur} min={0} max={40} step={0.5} onChange={v => patch('blur', v)} />
            </div>
          )}
        </>
      )}
    </div>
  );
}

function TextField({ label, value, onChange, placeholder }) {
  return (
    <label className="insp-color">
      <span>{label}</span>
      <input
        type="text"
        value={value ?? ''}
        placeholder={placeholder}
        onChange={e => onChange(e.target.value)}
        style={{ gridColumn: '2 / -1' }}
      />
    </label>
  );
}

/** Which sides of a box get a border ("trbl" = all four) */
function SidesPicker({ value, onChange }) {
  const sides = String(value ?? 'trbl');
  const toggle = k => {
    const next = ['t', 'r', 'b', 'l'].filter(s => (s === k ? !sides.includes(s) : sides.includes(s)));
    onChange(next.join(''));
  };
  return (
    <div className="insp-check" style={{ gap: 12 }}>
      <span style={{ minWidth: 78 }}>Border sides</span>
      {[
        ['t', 'Top'],
        ['r', 'Right'],
        ['b', 'Bottom'],
        ['l', 'Left'],
      ].map(([k, name]) => (
        <label key={k} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <input type="checkbox" checked={sides.includes(k)} onChange={() => toggle(k)} />
          {name[0]}
        </label>
      ))}
    </div>
  );
}

function AlignPicker({ label = 'Text align', alignX, alignY, onChange, xKey = 'alignX', yKey = 'alignY' }) {
  const cells = [
    ['left', 'top'],
    ['center', 'top'],
    ['right', 'top'],
    ['left', 'middle'],
    ['center', 'middle'],
    ['right', 'middle'],
    ['left', 'bottom'],
    ['center', 'bottom'],
    ['right', 'bottom'],
  ];
  return (
    <div className="insp-align">
      <span className="insp-align-label">{label}</span>
      <div className="insp-align-grid">
        {cells.map(([ax, ay]) => {
          const active = (alignX || 'center') === ax && (alignY || 'middle') === ay;
          return (
            <button
              key={`${ax}-${ay}`}
              type="button"
              className={`insp-align-cell${active ? ' active' : ''}`}
              title={`${ax} / ${ay}`}
              onClick={() => onChange({ [xKey]: ax, [yKey]: ay })}
            />
          );
        })}
      </div>
    </div>
  );
}

function LayerOrderEditor({ order, onChange }) {
  // Storage: low index = back. Display: front at top.
  const list = order?.length ? [...order] : [...DEFAULT_LAYER_ORDER];
  const display = [...list].reverse();
  const [dragId, setDragId] = useState(null);
  const [overId, setOverId] = useState(null);

  const reorderDisplay = (fromId, toId) => {
    if (!fromId || !toId || fromId === toId) return;
    const nextDisplay = [...display];
    const from = nextDisplay.indexOf(fromId);
    const to = nextDisplay.indexOf(toId);
    if (from < 0 || to < 0) return;
    nextDisplay.splice(from, 1);
    nextDisplay.splice(to, 0, fromId);
    onChange(nextDisplay.reverse());
  };

  return (
    <ul className="insp-layers">
      {display.map(id => (
        <li
          key={id}
          className={[
            'insp-layer-row',
            dragId === id ? 'dragging' : '',
            overId === id && dragId !== id ? 'drag-over' : '',
          ]
            .filter(Boolean)
            .join(' ')}
          draggable
          onDragStart={e => {
            setDragId(id);
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/plain', id);
          }}
          onDragOver={e => {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'move';
            if (overId !== id) setOverId(id);
          }}
          onDragLeave={() => {
            if (overId === id) setOverId(null);
          }}
          onDrop={e => {
            e.preventDefault();
            const fromId = e.dataTransfer.getData('text/plain') || dragId;
            reorderDisplay(fromId, id);
            setDragId(null);
            setOverId(null);
          }}
          onDragEnd={() => {
            setDragId(null);
            setOverId(null);
          }}
        >
          <span className="insp-layer-grip" aria-hidden>
            ⋮⋮
          </span>
          <span className="insp-layer-name">{ELEMENT_LABELS[id] || id}</span>
        </li>
      ))}
      <li className="insp-layer-hint">Drag to reorder · Top = front · Bottom = back</li>
    </ul>
  );
}

// Theme entries (layout.themes keys) that apply to each sheet tab
const TAB_THEMES = {
  Larvae: ['Instant', 'Passive', 'Income'],
  Quests: ['Quest'],
  Bounties: ['Bounty'],
  'Final Feasts': ['Final Feast'],
  Roles: ['Role'],
  'Actions (4 player)': ['Action'],
};

export function Inspector({ layout, tab, selectedId, onChange, onIconsDirChange, width, onResizeWidth }) {
  const [iconStatus, setIconStatus] = useState([]);
  const [iconsOpen, setIconsOpen] = useState(false);
  const [themesOpen, setThemesOpen] = useState(true);
  const [selectedOpen, setSelectedOpen] = useState(true);
  const [layersOpen, setLayersOpen] = useState(true);
  const [iconsDir, setIconsDir] = useState(layout?.iconsDir || '../');
  const resizeRef = useRef(null);
  const widthRef = useRef(width || 320);
  const onResizeWidthRef = useRef(onResizeWidth);
  widthRef.current = width || 320;
  onResizeWidthRef.current = onResizeWidth;

  useEffect(() => {
    setIconsDir(layout?.iconsDir || '../');
  }, [layout?.iconsDir]);

  useEffect(() => {
    if (selectedId) setSelectedOpen(true);
  }, [selectedId]);

  useEffect(() => {
    const handle = resizeRef.current;
    if (!handle) return undefined;
    let dragging = false;
    let startX = 0;
    let startW = 320;

    const onMove = (e) => {
      if (!dragging || !onResizeWidthRef.current) return;
      const dx = startX - e.clientX; // drag left = wider
      const next = Math.round(Math.min(640, Math.max(240, startW + dx)));
      onResizeWidthRef.current(next);
    };
    const onUp = () => {
      if (!dragging) return;
      dragging = false;
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
    const onDown = (e) => {
      if (e.button !== 0 || !onResizeWidthRef.current) return;
      dragging = true;
      startX = e.clientX;
      startW = widthRef.current;
      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';
      e.preventDefault();
    };

    handle.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      handle.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [layout ? 'ready' : 'loading']);

  const refreshIcons = () => {
    fetch('/api/icons/status')
      .then(r => r.json())
      .then(d => {
        if (d.ok) setIconStatus(d.icons || []);
      })
      .catch(() => {});
  };

  useEffect(() => {
    refreshIcons();
  }, [layout?.iconsDir]);

  const patch = (section, key, value) => {
    onChange({ [section]: { ...layout[section], [key]: value } });
  };

  const patchMany = (section, fields) => {
    onChange({ [section]: { ...layout[section], ...fields } });
  };

  const patchTheme = (type, key, value) => {
    onChange({
      themes: {
        ...layout.themes,
        [type]: { ...layout.themes[type], [key]: value },
      },
    });
  };

  if (!layout) {
    return (
      <aside className="inspector" style={width ? { width } : undefined}>
        <div className="inspector-resizer" ref={resizeRef} title="Drag to resize" />
        Loading…
      </aside>
    );
  }

  const sel = selectedId;
  const section = sel && layout[sel] ? layout[sel] : null;
  const statusMap = Object.fromEntries((iconStatus || []).map(i => [i.name, i]));
  const isText = sel && TEXT_ELEMENTS.has(sel);

  return (
    <aside className="inspector" style={width ? { width } : undefined}>
      <div className="inspector-resizer" ref={resizeRef} title="Drag to resize" />
      <h2>Inspector</h2>

      <Section
        title={sel ? `Selected: ${ELEMENT_LABELS[sel] || sel}` : 'Selected'}
        open={selectedOpen}
        onToggle={() => setSelectedOpen(o => !o)}
      >
        {sel && section ? (
          <>
            {'x' in section && !isEdgeLocked(layout, sel) && (
              <Num
                label={
                  anchorOf(layout, sel) === 'right'
                    ? 'Right inset'
                    : anchorOf(layout, sel) === 'center'
                      ? 'X offset'
                      : 'X'
                }
                value={section.x}
                min={anchorOf(layout, sel) === 'center' ? -600 : -100}
                max={1100}
                onChange={v => patch(sel, 'x', v)}
              />
            )}
            {'y' in section && (
              <Num label="Y" value={section.y} min={-100} max={1100} onChange={v => patch(sel, 'y', v)} />
            )}
            {'width' in section && (!section.fitWidth || section.fitText) && (
              <Num
                label="Width"
                value={section.width}
                min={24}
                max={Math.max(750, layout.canvas?.width || 750)}
                onChange={v => patch(sel, 'width', v)}
              />
            )}
            {'height' in section && (
              <Num
                label="Height"
                value={section.height}
                min={24}
                max={Math.max(1050, layout.canvas?.height || 1050)}
                onChange={v => patch(sel, 'height', v)}
              />
            )}
            {'size' in section && sel === 'typeBadge' && section.shape !== 'tab' && (
              <Num
                label="Size"
                value={section.size}
                min={40}
                max={200}
                onChange={v => onChange({ [sel]: { ...section, size: v, width: v, height: v } })}
              />
            )}
            {'rotation' in section && (
              <Num
                label={sel === 'hexagon' ? 'Orientation °' : 'Rotation °'}
                value={section.rotation ?? 0}
                min={sel === 'hexagon' ? 0 : -180}
                max={sel === 'hexagon' ? 180 : 360}
                step={sel === 'hexagon' ? 90 : 1}
                onChange={v => patch(sel, 'rotation', v)}
              />
            )}
            {'borderWidth' in section && (
              <Num label="Border" value={section.borderWidth} min={1} max={16} onChange={v => patch(sel, 'borderWidth', v)} />
            )}
            {'padding' in section && (
              <Num label="Padding" value={section.padding} min={0} max={40} onChange={v => patch(sel, 'padding', v)} />
            )}
            {'iconSize' in section && (
              <Num label="Icon size" value={section.iconSize} min={12} max={160} onChange={v => patch(sel, 'iconSize', v)} />
            )}
            {'iconScale' in section && (
              <Num
                label="Icon scale"
                value={section.iconScale}
                min={0.2}
                max={1}
                step={0.05}
                onChange={v => patch(sel, 'iconScale', v)}
              />
            )}

            {('radius' in section || 'borderSides' in section || 'background' in section) && (
              <div className="insp-selected-type">
                <h4>Shape &amp; fill</h4>
                {'radius' in section && (
                  <TextField
                    label="Corner radius"
                    value={section.radius}
                    placeholder="e.g. 40px or 50px 12px 55px 3px"
                    onChange={v => patch(sel, 'radius', v)}
                  />
                )}
                {'borderSides' in section && (
                  <SidesPicker value={section.borderSides} onChange={v => patch(sel, 'borderSides', v)} />
                )}
                {'background' in section && (
                  <label className="insp-num">
                    <span>Fill</span>
                    <select
                      value={section.background || 'primary'}
                      onChange={e => patch(sel, 'background', e.target.value)}
                      style={{ gridColumn: '2 / -1' }}
                    >
                      <option value="primary">Theme primary</option>
                      <option value="background">Theme background</option>
                      <option value="none">None</option>
                    </select>
                  </label>
                )}
                {'fillOpacity' in section && (
                  <Num
                    label="Fill opacity"
                    value={section.fillOpacity ?? 1}
                    min={0}
                    max={1}
                    step={0.01}
                    onChange={v => patch(sel, 'fillOpacity', v)}
                  />
                )}
              </div>
            )}

            {'fadeBottom' in section && (
              <Num
                label="Bottom fade"
                value={section.fadeBottom ?? 0}
                min={0}
                max={400}
                onChange={v => patch(sel, 'fadeBottom', v)}
              />
            )}

            {'text' in section && (
              <TextField label="Text" value={section.text} onChange={v => patch(sel, 'text', v)} />
            )}

            {'image' in section && (
              <TextField
                label="Icon file"
                value={section.image}
                placeholder="Bee Spot.png"
                onChange={v => patch(sel, 'image', v)}
              />
            )}

            {'perFontSize' in section && (
              <div className="insp-selected-type">
                <h4>Score</h4>
                <Num
                  label="“per” size"
                  value={section.perFontSize}
                  min={10}
                  max={80}
                  onChange={v => patch(sel, 'perFontSize', v)}
                />
                <Num
                  label="“per” raise"
                  value={-(section.perOffsetY ?? 0)}
                  min={-40}
                  max={80}
                  onChange={v => patch(sel, 'perOffsetY', -v)}
                />
                <Num label="Gap" value={section.gap ?? 14} min={0} max={80} onChange={v => patch(sel, 'gap', v)} />
              </div>
            )}

            {PENNANT_ELEMENTS.has(sel) && (
              <div className="insp-selected-type">
                <h4>Pennant icon</h4>
                <AlignPicker
                  label="Icon align"
                  alignX={section.iconAlignX}
                  alignY={section.iconAlignY}
                  xKey="iconAlignX"
                  yKey="iconAlignY"
                  onChange={fields => patchMany(sel, fields)}
                />
                <Num
                  label="Icon offset X"
                  value={section.iconOffsetX ?? 0}
                  min={-40}
                  max={40}
                  onChange={v => patch(sel, 'iconOffsetX', v)}
                />
                <Num
                  label="Icon offset Y"
                  value={section.iconOffsetY ?? 0}
                  min={-40}
                  max={40}
                  onChange={v => patch(sel, 'iconOffsetY', v)}
                />
              </div>
            )}

            {'fitWidth' in section && (
              <label className="insp-check">
                <input
                  type="checkbox"
                  checked={!!section.fitWidth && !section.fitText}
                  disabled={!!section.fitText}
                  onChange={e => patch(sel, 'fitWidth', e.target.checked)}
                />
                Fit width to content
              </label>
            )}

            {isText && (
              <div className="insp-selected-type">
                <h4>Font</h4>
                {'fontSize' in section && (
                  <Num
                    label={section.fitText ? 'Max font size' : 'Font size'}
                    value={section.fontSize}
                    min={10}
                    max={100}
                    onChange={v => patch(sel, 'fontSize', v)}
                  />
                )}
                <label className="insp-check">
                  <input
                    type="checkbox"
                    checked={!!section.fitText}
                    onChange={e => {
                      const on = e.target.checked;
                      patchMany(sel, on ? { fitText: true, fitWidth: false } : { fitText: false });
                    }}
                  />
                  Scale text to container
                </label>
                {'lineHeight' in section && (
                  <Num
                    label="Line height"
                    value={section.lineHeight}
                    min={0.9}
                    max={2}
                    step={0.05}
                    onChange={v => patch(sel, 'lineHeight', v)}
                  />
                )}
                {'fontWeight' in section && (
                  <Num
                    label="Weight"
                    value={section.fontWeight}
                    min={400}
                    max={800}
                    step={100}
                    onChange={v => patch(sel, 'fontWeight', v)}
                  />
                )}
                {'iconEm' in section && (
                  <Num
                    label="Icon size (em)"
                    value={section.iconEm ?? 1}
                    min={0.4}
                    max={1.5}
                    step={0.05}
                    onChange={v => patch(sel, 'iconEm', v)}
                  />
                )}
                {'color' in section && (
                  <Color label="Color" value={section.color} onChange={v => patch(sel, 'color', v)} />
                )}

                {(sel === 'cardId' || sel === 'cost') && (
                  <>
                    <TextField
                      label="Caption"
                      value={section.caption || ''}
                      placeholder="e.g. Turn order"
                      onChange={v => patch(sel, 'caption', v)}
                    />
                    {section.caption && (
                      <>
                        <Num
                          label="Caption size"
                          value={section.captionSize ?? 16}
                          min={8}
                          max={40}
                          onChange={v => patch(sel, 'captionSize', v)}
                        />
                        <Num
                          label="Caption from bottom"
                          value={section.captionOffsetY ?? 4}
                          min={-10}
                          max={40}
                          onChange={v => patch(sel, 'captionOffsetY', v)}
                        />
                      </>
                    )}
                  </>
                )}

                <AlignPicker
                  alignX={section.alignX}
                  alignY={section.alignY}
                  onChange={fields => patchMany(sel, fields)}
                />

                {'dropShadow' in section && (
                  <DropShadowEditor value={section.dropShadow} onChange={v => patch(sel, 'dropShadow', v)} />
                )}
              </div>
            )}
          </>
        ) : (
          <p className="insp-hint">Click a card element to edit position, size, and rotation.</p>
        )}
      </Section>

      <Section title="Render Order" open={layersOpen} onToggle={() => setLayersOpen(o => !o)}>
        <LayerOrderEditor
          order={layout.layerOrder}
          onChange={next => onChange({ layerOrder: next })}
        />
      </Section>

      <Section title="Themes" open={themesOpen} onToggle={() => setThemesOpen(o => !o)}>
        {(() => {
          const pat = { ...DEFAULT_PATTERN, ...(layout.pattern || {}) };
          const patchPattern = (key, value) => onChange({ pattern: { ...pat, [key]: value } });
          return (
            <div className="insp-theme">
              <h4>Plus pattern</h4>
              <Num
                label="Plus size"
                value={pat.size}
                min={4}
                max={40}
                step={1}
                onChange={v => patchPattern('size', v)}
              />
              <Num
                label="Spacing"
                value={pat.spacing}
                min={10}
                max={80}
                step={1}
                onChange={v => patchPattern('spacing', v)}
              />
              <Num
                label="Thickness"
                value={pat.thickness ?? 1.4}
                min={0.5}
                max={8}
                step={0.1}
                onChange={v => patchPattern('thickness', v)}
              />
              <label className="insp-num">
                <span>Layout</span>
                <select
                  value={
                    pat.mode === 'grid' || pat.mode === 'checkerboard' ? pat.mode : 'brick'
                  }
                  onChange={e => patchPattern('mode', e.target.value)}
                  style={{ gridColumn: '2 / -1' }}
                >
                  <option value="brick">Brick</option>
                  <option value="grid">Grid</option>
                  <option value="checkerboard">Checkerboard</option>
                </select>
              </label>
            </div>
          );
        })()}
        {(() => {
          const themeKeys = (TAB_THEMES[tab] || TAB_THEMES.Larvae).filter(t => layout.themes?.[t]);
          return themeKeys.map(type => (
          <div key={type} className="insp-theme">
            <h4>{type}</h4>
            <Color label="Primary" value={layout.themes[type].primary} onChange={v => patchTheme(type, 'primary', v)} />
            <Color
              label="Background"
              value={layout.themes[type].background}
              onChange={v => patchTheme(type, 'background', v)}
            />
            <Num
              label="Pattern opacity"
              value={layout.themes[type].patternOpacity}
              min={0}
              max={1}
              step={0.01}
              onChange={v => patchTheme(type, 'patternOpacity', v)}
            />
          </div>
          ));
        })()}
      </Section>

      <Section title="Directory & Icon Status" open={iconsOpen} onToggle={() => setIconsOpen(o => !o)}>
        <div className="insp-icons">
          <label className="insp-num">
            <span>iconsDir</span>
            <input
              type="text"
              value={iconsDir}
              onChange={e => setIconsDir(e.target.value)}
              onBlur={() => {
                onChange({ iconsDir });
                onIconsDirChange?.(iconsDir);
                setTimeout(refreshIcons, 300);
              }}
            />
          </label>
          <button type="button" onClick={refreshIcons}>
            Refresh status
          </button>
          <ul className="icon-status-list">
            {ALL_ICON_FILES.map(name => {
              const st = statusMap[name];
              const ok = st?.found;
              return (
                <li key={name}>
                  <span className={`badge ${ok ? 'ok' : 'missing'}`}>{ok ? '●' : '○'}</span>
                  {name}
                </li>
              );
            })}
          </ul>
        </div>
      </Section>
    </aside>
  );
}
