import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  syncSheet,
  syncAllTabs,
  parseCached,
  DEFAULT_SHEET_ID,
  DEFAULT_TAB,
  KNOWN_TABS,
  hasServiceAccount,
} from './sheets.js';
import { getIconStatus, resolveIcon, resolveArt } from './icons.js';
import { exportCards } from './export.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const LAYOUT_PATH = path.join(ROOT, 'layout-config.json');
const PORT = process.env.PORT || 5174;

const app = express();
app.use(cors());
app.use(express.json({ limit: '20mb' }));

function readLayout() {
  if (!fs.existsSync(LAYOUT_PATH)) {
    // Write will happen from frontend default; return null
    return null;
  }
  return JSON.parse(fs.readFileSync(LAYOUT_PATH, 'utf8'));
}

function writeLayout(layout) {
  fs.writeFileSync(LAYOUT_PATH, JSON.stringify(layout, null, 2), 'utf8');
}

function getIconsDir() {
  const layout = readLayout();
  return layout?.iconsDir || '../';
}

// Sync sheets
app.get('/api/sync', async (req, res) => {
  try {
    const sheetId = req.query.sheetId || DEFAULT_SHEET_ID;
    const tab = req.query.tab || DEFAULT_TAB;
    // Sync every tab; the response carries the cards for the requested tab.
    const result = await syncAllTabs({ sheetId, tab });
    res.json({ ok: true, ...result, serviceAccount: hasServiceAccount() });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.get('/api/cards', async (req, res) => {
  try {
    const tab = req.query.tab || DEFAULT_TAB;
    const sheetId = req.query.sheetId || DEFAULT_SHEET_ID;
    const cached = parseCached(tab);
    if (cached) {
      return res.json({
        ok: true,
        ...cached,
        sheetId,
        serviceAccount: hasServiceAccount(),
      });
    }
    const result = await syncSheet({ sheetId, tab });
    res.json({ ok: true, ...result, serviceAccount: hasServiceAccount() });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.get('/api/meta', (req, res) => {
  res.json({
    ok: true,
    defaultSheetId: DEFAULT_SHEET_ID,
    defaultTab: DEFAULT_TAB,
    knownTabs: KNOWN_TABS,
    serviceAccount: hasServiceAccount(),
    iconsDir: getIconsDir(),
    iconStatus: getIconStatus(getIconsDir()),
  });
});

app.get('/api/icons/status', (req, res) => {
  res.json({ ok: true, iconsDir: getIconsDir(), icons: getIconStatus(getIconsDir()) });
});

app.get('/icons/:filename', (req, res) => {
  const filename = decodeURIComponent(req.params.filename);
  // Prevent path traversal
  if (filename.includes('..') || filename.includes('/') || filename.includes('\\')) {
    return res.status(400).send('Invalid');
  }
  const resolved = resolveIcon(filename, getIconsDir());
  if (!resolved) return res.status(404).send('Not found');
  res.sendFile(resolved);
});

app.get('/art/:filename', (req, res) => {
  const filename = decodeURIComponent(req.params.filename);
  if (filename.includes('..') || filename.includes('/') || filename.includes('\\')) {
    return res.status(400).send('Invalid');
  }
  const resolved = resolveArt(filename);
  if (!resolved) {
    // SVG placeholder
    res.type('svg').send(`<svg xmlns="http://www.w3.org/2000/svg" width="400" height="500" viewBox="0 0 400 500"><rect fill="#e8e8e8" width="400" height="500"/><text x="200" y="250" text-anchor="middle" fill="#999" font-family="sans-serif" font-size="18">No Art</text></svg>`);
    return;
  }
  res.sendFile(resolved);
});

app.get('/api/layout', (req, res) => {
  const layout = readLayout();
  res.json({ ok: true, layout });
});

app.post('/api/layout', (req, res) => {
  try {
    writeLayout(req.body);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post('/api/export', async (req, res) => {
  try {
    const { options = {} } = req.body;
    const sheetId = options.sheetId || DEFAULT_SHEET_ID;
    const tab = options.tab || DEFAULT_TAB;
    // Auto-sync before export
    const synced = await syncSheet({ sheetId, tab });
    let cards = synced.cards;
    if (options.cardId != null && options.cardId !== '') {
      cards = synced.cards.filter(c => String(c.id) === String(options.cardId));
      if (!cards.length) {
        return res.status(404).json({ ok: false, error: `Card id ${options.cardId} not found` });
      }
    }
    const layout = readLayout() || req.body.layout;
    const baseUrl = `http://127.0.0.1:${PORT}`;
    // Card back from parent
    const backPath = path.resolve(ROOT, '..', 'Larvae Card Back.png');
    const result = await exportCards({
      cards,
      layout,
      options: { ...options, cardBackPath: backPath },
      baseUrl,
    });
    res.json({ ok: true, ...result });
  } catch (err) {
    console.error(err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.use('/exports', express.static(path.join(ROOT, 'exports')));

// Serve public/ (export-render.html for Playwright) BEFORE dist
app.use(express.static(path.join(ROOT, 'public')));

// In production, serve Vite build
const dist = path.join(ROOT, 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get('*', (req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.listen(PORT, () => {
  console.log(`Card layout server on http://localhost:${PORT}`);
  // Warm sync
  syncSheet().then(r => console.log(`Synced ${r.count} cards (${r.mode})`)).catch(e => console.warn('Startup sync:', e.message));
});
