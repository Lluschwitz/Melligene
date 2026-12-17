#!/usr/bin/env node
/**
 * TTS deck pipeline, step 1: Google Sheet → card sheets + manifest.
 *
 *   npm run tts:export -- "Final Feasts" [Larvae ...]
 *   npm run tts:export -- --all            (every deck with status "pipeline")
 *
 * Writes exports/tts/<run>/ with one PNG per sheet and manifest.json describing
 * every card (sheet, slot, description). Starts the designer server on :5174 if
 * it is not already running (the card renderer needs its icons and art).
 */
import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import { syncSheet, loadCachedCsv } from '../server/sheets.js';
import { parseCsv, rowsToCards } from '../src/lib/sheetData.js';
import { exportCards } from '../server/export.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PORT = process.env.PORT || 5174;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const config = JSON.parse(fs.readFileSync(path.join(ROOT, 'tts-decks.json'), 'utf8'));

/**
 * Card description exactly as TTS scripts expect: "Header: (value)" blocks, one per sheet
 * column in order. Columns with a blank header are spacer columns and are left out.
 */
export function describe(raw) {
  return raw
    .filter(([h]) => String(h).trim() !== '')
    .map(([h, v]) => `${h}: (${v})`)
    .join('\n\n');
}

function slug(s) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function stamp() {
  const d = new Date();
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}`;
}

async function serverUp() {
  try {
    const res = await fetch(`${BASE_URL}/api/meta`);
    return res.ok;
  } catch {
    return false;
  }
}

async function ensureServer() {
  if (await serverUp()) return null;
  const child = spawn(process.execPath, [path.join(ROOT, 'server', 'index.js')], {
    cwd: ROOT,
    stdio: 'ignore',
  });
  for (let i = 0; i < 60; i++) {
    await new Promise(r => setTimeout(r, 500));
    if (await serverUp()) return child;
  }
  child.kill();
  throw new Error(`Designer server did not start on ${BASE_URL}`);
}

function pickDecks(args) {
  if (args.includes('--all')) {
    return Object.keys(config.decks).filter(d => config.decks[d].status === 'pipeline');
  }
  const names = args.filter(a => !a.startsWith('--'));
  if (!names.length) {
    throw new Error('Name one or more decks, or pass --all. Decks: ' + Object.keys(config.decks).join(', '));
  }
  for (const n of names) {
    if (!config.decks[n]) throw new Error(`Unknown deck "${n}". Add it to tts-decks.json first.`);
  }
  return names;
}

async function main() {
  const decks = pickDecks(process.argv.slice(2));
  const defaultResolution = config.resolution || 'mid-res';
  const runId = stamp();
  const runDir = path.join(ROOT, 'exports', 'tts', runId);
  fs.mkdirSync(runDir, { recursive: true });

  const layoutPath = path.join(ROOT, 'layout-config.json');
  const layout = fs.existsSync(layoutPath) ? JSON.parse(fs.readFileSync(layoutPath, 'utf8')) : null;

  const server = await ensureServer();
  const manifest = { runId, cloudFolder: config.cloudFolder, decks: [] };

  try {
    for (const deckName of decks) {
      const { tab } = config.decks[deckName];
      // A deck can override the default resolution in tts-decks.json
      const resolution = config.decks[deckName].resolution || defaultResolution;
      const synced = await syncSheet({ tab });
      if (synced.fromCache) console.warn(`! ${deckName}: live sheet fetch failed, using cached CSV`);
      const cards = rowsToCards(parseCsv(loadCachedCsv(tab)), { tab, includeRaw: true });
      if (!cards.length) throw new Error(`${deckName}: no cards in sheet tab "${tab}"`);

      const prefix = `${slug(deckName)}_${runId}_`;
      console.log(`${deckName}: rendering ${cards.length} cards at ${resolution}…`);
      const result = await exportCards({
        cards,
        layout,
        options: { mode: 'tts', resolution, fitGrid: true, outDir: runDir, filePrefix: prefix },
        baseUrl: BASE_URL,
      });

      const perSheet = 70;
      manifest.decks.push({
        deckName,
        tab,
        resolution,
        sheets: result.sheetInfo.map(s => ({ ...s, path: path.join(runDir, s.file), url: null })),
        cards: cards.map((c, i) => ({
          id: c.id,
          sheet: Math.floor(i / perSheet), // 0-based sheet index
          slot: i % perSheet, // 0-based cell in that sheet
          description: describe(c.raw),
        })),
      });
      for (const s of result.sheetInfo) {
        console.log(`  ${s.file}  ${s.cols}×${s.rows} grid, ${s.width}×${s.height}px, ${s.count} cards`);
      }
    }
  } finally {
    if (server) server.kill();
  }

  const manifestPath = path.join(runDir, 'manifest.json');
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
  console.log(`\nManifest: ${manifestPath}`);
}

main().catch(err => {
  console.error(err.message || err);
  process.exit(1);
});
