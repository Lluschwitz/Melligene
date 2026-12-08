/**
 * Runs before every dev/build:
 *  1. Copies the icon PNGs the card renderer needs into public/icons/
 *  2. Snapshots each published sheet tab into public/data/ (offline fallback for visitors)
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { csvToCards, publicCsvUrl } from '../../card-layout-scripts/src/lib/sheetData.js';
import { REQUIRED_ICONS, resolveIcon } from '../../card-layout-scripts/server/icons.js';
import { CARD_SOURCES } from '../src/cardTypes/sources.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SITE = path.resolve(__dirname, '..');
const ICONS_OUT = path.join(SITE, 'public', 'icons');
const DATA_OUT = path.join(SITE, 'public', 'data');
const LAYOUT = path.resolve(SITE, '..', 'card-layout-scripts', 'layout-config.json');

const isCI = !!process.env.CI;

function copyIcons() {
  fs.mkdirSync(ICONS_OUT, { recursive: true });
  const iconsDir = fs.existsSync(LAYOUT)
    ? JSON.parse(fs.readFileSync(LAYOUT, 'utf8')).iconsDir || '../'
    : '../';
  const missing = [];
  for (const name of REQUIRED_ICONS) {
    const src = resolveIcon(name, iconsDir);
    if (!src) {
      missing.push(name);
      continue;
    }
    fs.copyFileSync(src, path.join(ICONS_OUT, name));
  }
  console.log(`[prepare] Copied ${REQUIRED_ICONS.length - missing.length} icons`);
  if (missing.length) console.warn(`[prepare] Missing icons: ${missing.join(', ')}`);
}

async function snapshotTabs() {
  fs.mkdirSync(DATA_OUT, { recursive: true });
  const metaPath = path.join(DATA_OUT, 'snapshot.json');
  const meta = fs.existsSync(metaPath) ? JSON.parse(fs.readFileSync(metaPath, 'utf8')) : {};

  for (const { tab } of CARD_SOURCES) {
    const out = path.join(DATA_OUT, `${tab}.csv`);
    try {
      const res = await fetch(publicCsvUrl(undefined, tab));
      if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
      const csv = await res.text();
      const count = csvToCards(csv, { tab }).length;
      if (!count) throw new Error('no cards parsed (is the sheet still shared "Anyone with the link"?)');
      fs.writeFileSync(out, csv, 'utf8');
      meta[tab] = { fetchedAt: new Date().toISOString(), count };
      console.log(`[prepare] Snapshot ${tab}: ${count} cards`);
    } catch (err) {
      // In CI a failed snapshot fails the build, so the previous deploy stays live
      if (isCI || !fs.existsSync(out)) {
        throw new Error(`[prepare] Could not snapshot "${tab}": ${err.message}`);
      }
      console.warn(`[prepare] Could not refresh "${tab}" (${err.message}); keeping existing snapshot`);
    }
  }
  fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2), 'utf8');
}

copyIcons();
await snapshotTabs();
