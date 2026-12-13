import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  DEFAULT_SHEET_ID,
  DEFAULT_TAB,
  KNOWN_TABS,
  parseCsv,
  publicCsvUrl,
  rowsToCards,
} from '../src/lib/sheetData.js';

export { DEFAULT_SHEET_ID, DEFAULT_TAB, KNOWN_TABS };

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CACHE_DIR = path.join(ROOT, '.cache');
const ICONS_CACHE = path.join(CACHE_DIR, 'icons');
const CREDENTIALS = path.join(ROOT, 'google-credentials.json');

function ensureDirs() {
  fs.mkdirSync(CACHE_DIR, { recursive: true });
  fs.mkdirSync(ICONS_CACHE, { recursive: true });
}

async function fetchCsvPublic(sheetId, tab) {
  const res = await fetch(publicCsvUrl(sheetId, tab));
  if (!res.ok) throw new Error(`Sheets fetch failed: ${res.status} ${res.statusText}`);
  return await res.text();
}

async function fetchViaServiceAccount(sheetId, tab, { syncIcons = true } = {}) {
  const { google } = await import('googleapis');
  const auth = new google.auth.GoogleAuth({
    keyFile: CREDENTIALS,
    scopes: [
      'https://www.googleapis.com/auth/spreadsheets.readonly',
      'https://www.googleapis.com/auth/drive.readonly',
    ],
  });
  const sheets = google.sheets({ version: 'v4', auth });
  const drive = google.drive({ version: 'v3', auth });

  const range = `'${tab}'`;
  const result = await sheets.spreadsheets.values.get({ spreadsheetId: sheetId, range });
  const values = result.data.values || [];
  // Convert to CSV-ish for caching
  const csv = values.map(row => row.map(cell => {
    const s = String(cell ?? '');
    if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  }).join(',')).join('\n');

  // Sync icons from parent Drive folder
  if (!syncIcons) return csv;
  try {
    const meta = await drive.files.get({ fileId: sheetId, fields: 'parents', supportsAllDrives: true });
    const parentId = meta.data.parents?.[0];
    if (parentId) {
      ensureDirs();
      const list = await drive.files.list({
        q: `'${parentId}' in parents and mimeType='image/png' and trashed=false`,
        fields: 'files(id,name)',
        supportsAllDrives: true,
        includeItemsFromAllDrives: true,
        pageSize: 200,
      });
      for (const file of list.data.files || []) {
        const dest = path.join(ICONS_CACHE, file.name);
        const dl = await drive.files.get({ fileId: file.id, alt: 'media', supportsAllDrives: true }, { responseType: 'stream' });
        await new Promise((resolve, reject) => {
          const w = fs.createWriteStream(dest);
          dl.data.pipe(w);
          w.on('finish', resolve);
          w.on('error', reject);
        });
      }
    }
  } catch (err) {
    console.warn('Drive icon sync skipped:', err.message);
  }

  return csv;
}

export function loadCachedCsv(tab = DEFAULT_TAB) {
  ensureDirs();
  const p = path.join(CACHE_DIR, `${tab}.csv`);
  if (!fs.existsSync(p)) return null;
  return fs.readFileSync(p, 'utf8');
}

export function parseCached(tab = DEFAULT_TAB) {
  const csv = loadCachedCsv(tab);
  if (!csv) return null;
  const rows = parseCsv(csv);
  const cards = rowsToCards(rows, { tab });
  return { cards, count: cards.length, mode: 'cache', fromCache: true, tab };
}

export async function syncSheet({ sheetId = DEFAULT_SHEET_ID, tab = DEFAULT_TAB, syncIcons = true } = {}) {
  ensureDirs();
  let csv;
  let mode = 'public';
  let fromCache = false;

  try {
    if (fs.existsSync(CREDENTIALS)) {
      mode = 'service-account';
      csv = await fetchViaServiceAccount(sheetId, tab, { syncIcons });
    } else {
      csv = await fetchCsvPublic(sheetId, tab);
    }
    const cachePath = path.join(CACHE_DIR, `${tab}.csv`);
    fs.writeFileSync(cachePath, csv, 'utf8');
  } catch (err) {
    console.warn('Live sync failed, trying cache:', err.message);
    csv = loadCachedCsv(tab);
    if (!csv) throw new Error(`Sync failed and no cache: ${err.message}`);
    fromCache = true;
    mode = 'cache';
  }

  const rows = parseCsv(csv);
  const cards = rowsToCards(rows, { tab });
  return { cards, count: cards.length, mode, fromCache, sheetId, tab };
}

/**
 * Sync every known tab. Returns the result for `tab` (the currently viewed one)
 * plus a per-tab summary. Fails only if the requested tab itself fails.
 */
export async function syncAllTabs({ sheetId = DEFAULT_SHEET_ID, tab = DEFAULT_TAB } = {}) {
  const tabs = KNOWN_TABS.includes(tab) ? KNOWN_TABS : [...KNOWN_TABS, tab];
  const summary = [];
  let current = null;
  let currentError = null;
  let iconsSynced = false;

  for (const t of tabs) {
    try {
      const r = await syncSheet({ sheetId, tab: t, syncIcons: !iconsSynced });
      iconsSynced = true;
      summary.push({ tab: t, ok: true, count: r.count, mode: r.mode, fromCache: r.fromCache });
      if (t === tab) current = r;
    } catch (err) {
      summary.push({ tab: t, ok: false, error: err.message });
      if (t === tab) currentError = err;
    }
  }

  if (!current) throw currentError || new Error('Sync failed');
  return { ...current, tabs: summary };
}

export function hasServiceAccount() {
  return fs.existsSync(CREDENTIALS);
}
