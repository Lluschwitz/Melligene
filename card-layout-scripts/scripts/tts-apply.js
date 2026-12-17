#!/usr/bin/env node
/**
 * TTS deck pipeline: turn a manifest into ready-to-run Lua for tts_lua_run.
 *
 *   npm run tts:apply -- <manifest.json> [--url <sheet file>=<url> ...]
 *
 * --url records the Steam Cloud URL of an uploaded sheet in the manifest.
 * Then, for every deck, writes next to the manifest:
 *   verify-before-<deck>.lua  compare live descriptions with the sheet (read-only)
 *   apply-<deck>.lua          rebuild the deck (needs every sheet URL)
 *   verify-after-<deck>.lua   check the rebuilt deck
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const args = process.argv.slice(2);
const manifestPath = args[0];
if (!manifestPath || !fs.existsSync(manifestPath)) {
  console.error('Usage: npm run tts:apply -- <manifest.json> [--url <sheet file>=<url> ...]');
  process.exit(1);
}
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

for (let i = 1; i < args.length; i++) {
  if (args[i] !== '--url') continue;
  const [file, ...rest] = String(args[++i] || '').split('=');
  const url = rest.join('=');
  const sheet = manifest.decks.flatMap(d => d.sheets).find(s => s.file === file);
  if (!sheet || !url) {
    console.error(`Unknown sheet or empty URL: ${file}`);
    process.exit(1);
  }
  sheet.url = url;
}
fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));

const applyLua = fs.readFileSync(path.join(ROOT, 'tts', 'apply-deck.lua'), 'utf8');
const verifyLua = fs.readFileSync(path.join(ROOT, 'tts', 'verify-deck.lua'), 'utf8');
const dir = path.dirname(manifestPath);
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function embed(deck) {
  const data = {
    deckName: deck.deckName,
    sheets: deck.sheets.map(s => ({ url: s.url, cols: s.cols, rows: s.rows })),
    cards: deck.cards,
  };
  const json = JSON.stringify(data);
  if (json.includes(']==]')) throw new Error('Manifest text contains "]==]"; cannot embed');
  return `local DATA = [==[${json}]==]\n`;
}

for (const deck of manifest.decks) {
  const s = slug(deck.deckName);
  const data = embed(deck);
  fs.writeFileSync(path.join(dir, `verify-before-${s}.lua`), data + verifyLua + '\nreturn JSON.encode(verifyDeck(JSON.decode(DATA), "before"))\n');
  fs.writeFileSync(path.join(dir, `verify-after-${s}.lua`), data + verifyLua + '\nreturn JSON.encode(verifyDeck(JSON.decode(DATA), "after"))\n');
  const missing = deck.sheets.filter(x => !x.url).map(x => x.file);
  if (missing.length) {
    console.log(`${deck.deckName}: verify scripts written; apply needs URLs for ${missing.join(', ')}`);
  } else {
    fs.writeFileSync(path.join(dir, `apply-${s}.lua`), data + applyLua + '\nreturn JSON.encode(applyDeck(JSON.decode(DATA)))\n');
    console.log(`${deck.deckName}: verify + apply scripts written`);
  }
}
console.log(`Folder: ${dir}`);
