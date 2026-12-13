import { useState } from 'react';

const RESOLUTIONS = [
  { id: 'tts-safe', label: 'TTS Safe 409×573', cardW: 409, cardH: 573 },
  { id: 'high-res', label: 'High-Res 750×1050', cardW: 750, cardH: 1050 },
  { id: 'ultra-2x', label: 'Ultra 1500×2100 (2×)', cardW: 1500, cardH: 2100 },
  { id: 'ultra-3x', label: 'Print 2250×3150 (3×)', cardW: 2250, cardH: 3150 },
];

/** TTS / Unity commonly fails decoding textures above 4096 on a side. */
const TTS_MAX_EDGE = 4096;

function cardLabel(card) {
  if (!card) return 'None selected';
  const name = card.name || '(unnamed)';
  return `#${card.id} · ${card.type || 'Card'} · ${name}`;
}

export function ExportModal({ open, onClose, sheetId, tab, layout, currentCard, landscape = false }) {
  const [mode, setMode] = useState('tts');
  const [resolution, setResolution] = useState('tts-safe');
  // TTS decks are limited to 10 columns × 7 rows.
  const [cols, setCols] = useState(10);
  const [rows, setRows] = useState(7);
  const [includeBack, setIncludeBack] = useState(false);
  const [generateTtsJson, setGenerateTtsJson] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  if (!open) return null;

  const resMeta = RESOLUTIONS.find(r => r.id === resolution) || RESOLUTIONS[0];
  // Bounty / Final Feast / Role cards are landscape: same sizes with width and height swapped
  const cardW = landscape ? resMeta.cardH : resMeta.cardW;
  const cardH = landscape ? resMeta.cardW : resMeta.cardH;
  // In TTS sheets, landscape cards are rotated 90° into portrait cells (10×7 grid limit)
  const cellW = mode === 'tts' && landscape ? cardH : cardW;
  const cellH = mode === 'tts' && landscape ? cardW : cardH;
  const sheetW = Number(cols) * cellW;
  const sheetH = Number(rows) * cellH;
  const ttsTooLarge =
    mode === 'tts' && (sheetW > TTS_MAX_EDGE || sheetH > TTS_MAX_EDGE);
  const currentDisabled = !currentCard;

  const runExport = async () => {
    if (mode === 'current' && !currentCard) {
      setError('No card selected to export');
      return;
    }
    setBusy(true);
    setError('');
    setResult(null);
    setProgress(
      mode === 'current'
        ? `Exporting ${cardLabel(currentCard)}…`
        : 'Exporting… this may take a while'
    );
    try {
      const exportMode = mode === 'current' ? 'individual' : mode;
      const res = await fetch('/api/export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          layout,
          options: {
            mode: exportMode,
            resolution,
            cols: Number(cols),
            rows: Number(rows),
            includeBack,
            generateTtsJson: mode === 'tts' && generateTtsJson,
            sheetId,
            tab,
            cardId: mode === 'current' ? currentCard.id : undefined,
          },
        }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || 'Export failed');
      setResult(data);
      setProgress('Done');
    } catch (err) {
      setError(err.message);
      setProgress('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <header className="modal-header">
          <h2>Export</h2>
          <button type="button" className="modal-close" onClick={onClose}>
            ×
          </button>
        </header>

        <div className="modal-body">
          <fieldset>
            <legend>Mode</legend>
            <label>
              <input
                type="radio"
                name="mode"
                checked={mode === 'tts'}
                onChange={() => setMode('tts')}
              />
              TTS sheets
            </label>
            <label>
              <input
                type="radio"
                name="mode"
                checked={mode === 'individual'}
                onChange={() => setMode('individual')}
              />
              Individual PNGs (all cards)
            </label>
            <label>
              <input
                type="radio"
                name="mode"
                checked={mode === 'current'}
                onChange={() => setMode('current')}
                disabled={currentDisabled}
              />
              Current card only
              <span className="modal-hint"> — {cardLabel(currentCard)}</span>
            </label>
          </fieldset>

          <fieldset>
            <legend>Resolution</legend>
            {RESOLUTIONS.map(r => (
              <label key={r.id}>
                <input
                  type="radio"
                  name="res"
                  checked={resolution === r.id}
                  onChange={() => setResolution(r.id)}
                />
                {landscape ? r.label.replace(/(\d+)×(\d+)/, '$2×$1') : r.label}
              </label>
            ))}
          </fieldset>

          {mode === 'tts' && (
            <div className="modal-grid">
              <label>
                Columns
                <input type="number" min={1} max={10} value={cols} onChange={e => setCols(Math.min(10, e.target.value))} />
              </label>
              <label>
                Rows
                <input type="number" min={1} max={7} value={rows} onChange={e => setRows(Math.min(7, e.target.value))} />
              </label>
            </div>
          )}

          {mode === 'tts' && (
            <p className={ttsTooLarge ? 'modal-error' : 'modal-progress'}>
              Sheet size: {sheetW}×{sheetH}px
              {ttsTooLarge
                ? ` — too large for TTS (max ~${TTS_MAX_EDGE}px per side). Use “TTS Safe” or fewer columns/rows.`
                : ' — OK for TTS (max 10 columns × 7 rows).'}
              {landscape ? ' Landscape cards are rotated 90° in the sheet; rotate the deck in TTS to read them.' : ''}
            </p>
          )}

          <label className="modal-check">
            <input type="checkbox" checked={includeBack} onChange={e => setIncludeBack(e.target.checked)} />
            Include card back
          </label>

          {mode === 'tts' && (
            <label className="modal-check">
              <input
                type="checkbox"
                checked={generateTtsJson}
                onChange={e => setGenerateTtsJson(e.target.checked)}
              />
              Generate TTS JSON
            </label>
          )}

          {progress ? <p className="modal-progress">{progress}</p> : null}
          {error ? <p className="modal-error">{error}</p> : null}

          {result?.files?.length ? (
            <div className="modal-files">
              <h3>Files ({result.files.length})</h3>
              <ul>
                {result.files.map(f => (
                  <li key={f}>
                    <a href={`/exports/${encodeURIComponent(f)}`} target="_blank" rel="noreferrer">
                      {f}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>

        <footer className="modal-footer">
          <button type="button" onClick={onClose}>
            Close
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={runExport}
            disabled={busy || (mode === 'current' && currentDisabled)}
          >
            {busy ? 'Working…' : 'Start Export'}
          </button>
        </footer>
      </div>
    </div>
  );
}
