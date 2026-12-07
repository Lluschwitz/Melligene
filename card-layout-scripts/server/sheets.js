import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CACHE_DIR = path.join(ROOT, '.cache');
const ICONS_CACHE = path.join(CACHE_DIR, 'icons');
const CREDENTIALS = path.join(ROOT, 'google-credentials.json');

export const DEFAULT_SHEET_ID = '1gGV1za5x7z5gHSS-H3wuz6lzDPnlsy1OMjGMZSeejc4';
export const DEFAULT_TAB = 'Larvae';
export const KNOWN_TABS = ['Larvae', 'Quests', 'Bounties', 'Final Feasts', 'Roles'];

function ensureDirs() {
  fs.mkdirSync(CACHE_DIR, { recursive: true });
  fs.mkdirSync(ICONS_CACHE, { recursive: true });
}

function parseCsv(text) {
  // Robust CSV parser handling quoted fields with commas and newlines
  const rows = [];
  let row = [];
  let cell = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    const next = text[i + 1];
    if (inQuotes) {
      if (c === '"' && next === '"') { cell += '"'; i++; }
      else if (c === '"') inQuotes = false;
      else cell += c;
    } else {
      if (c === '"') inQuotes = true;
      else if (c === ',') { row.push(cell); cell = ''; }
      else if (c === '\n' || (c === '\r' && next === '\n')) {
        if (c === '\r') i++;
        row.push(cell); cell = '';
        if (row.some(v => v.trim() !== '')) rows.push(row);
        row = [];
      } else if (c !== '\r') cell += c;
    }
  }
  if (cell.length || row.length) {
    row.push(cell);
    if (row.some(v => v.trim() !== '')) rows.push(row);
  }
  return rows;
}

function rowsToCards(rows) {
  if (!rows.length) return [];
  const headers = rows[0].map(h => h.trim());
  const cards = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    const obj = {};
    headers.forEach((h, idx) => {
      if (h) obj[h] = (r[idx] ?? '').trim();
    });
    // Skip blank trailing rows where Type and Card ID are empty
    if (!obj['Card ID'] && !obj['Type']) continue;
    // Normalize / aliases
    obj.id = obj['Card ID'] || '';
    obj.type = obj['Type'] || '';
    obj.name = obj['Name'] || (obj.id ? `Larva #${obj.id}` : '');
    obj.effect = obj['Effect'] || '';
    obj.flavor = obj['Flavor'] || obj['Flavor Text'] || '';
    obj.cost = obj['Cost'] || '';
    obj.royalJelly = obj['Royal Jelly'] || '';
    obj.requirementIcons = obj['Requirement Icons'] || '';
    obj.tag1 = obj['Tag 1'] || '';
    obj.tag2 = obj['Tag 2'] || '';
    obj.image = obj['Image'] || '';
    obj.playerCount = obj['Player Count'] || '';
    obj.jackCost = obj['Jack Cost'] || '';
    obj.cardType = obj['Card Type'] || '';
    cards.push(obj);
  }
  return cards;
}

async function fetchCsvPublic(sheetId, tab) {
  const url = `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(tab)}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Sheets fetch failed: ${res.status} ${res.statusText}`);
  return await res.text();
}

async function fetchViaServiceAccount(sheetId, tab) {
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
  const cards = rowsToCards(rows);
  return { cards, count: cards.length, mode: 'cache', fromCache: true, tab };
}

export async function syncSheet({ sheetId = DEFAULT_SHEET_ID, tab = DEFAULT_TAB } = {}) {
  ensureDirs();
  let csv;
  let mode = 'public';
  let fromCache = false;

  try {
    if (fs.existsSync(CREDENTIALS)) {
      mode = 'service-account';
      csv = await fetchViaServiceAccount(sheetId, tab);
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
  const cards = rowsToCards(rows);
  return { cards, count: cards.length, mode, fromCache, sheetId, tab };
}

export function hasServiceAccount() {
  return fs.existsSync(CREDENTIALS);
}
