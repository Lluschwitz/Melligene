import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { chromium } from 'playwright';
import { PNG } from 'pngjs';
import { mergeLayout, resolveLayout } from '../src/lib/defaultLayout.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const EXPORTS = path.join(ROOT, 'exports');

/**
 * Cursor / sandboxes often redirect PLAYWRIGHT_BROWSERS_PATH into a rotating
 * temp cache. Pin to the stable per-user install so export keeps working.
 */
function pinPlaywrightBrowsersPath() {
  const stable = path.join(
    process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'),
    'ms-playwright'
  );
  const cur = process.env.PLAYWRIGHT_BROWSERS_PATH || '';
  const looksEphemeral =
    !cur ||
    /cursor-sandbox-cache|Temp[/\\]/i.test(cur) ||
    !fs.existsSync(cur);
  if (looksEphemeral && fs.existsSync(stable)) {
    process.env.PLAYWRIGHT_BROWSERS_PATH = stable;
  }
}

function ensureExports() {
  fs.mkdirSync(EXPORTS, { recursive: true });
}

async function waitBrief(page, ms) {
  if (typeof page.waitForTimeout === 'function') {
    await page.waitForTimeout(ms);
  } else {
    await new Promise(r => setTimeout(r, ms));
  }
}

function cardSizeForResolution(resolution, landscape = false) {
  let w;
  let h;
  switch (resolution) {
    case 'tts-safe':
      [w, h] = [409, 573];
      break;
    case 'mid-res':
      [w, h] = [600, 840];
      break;
    case 'ultra-2x':
      [w, h] = [1500, 2100];
      break;
    case 'ultra-3x':
      [w, h] = [2250, 3150];
      break;
    case 'high-res':
    default:
      [w, h] = [750, 1050];
  }
  // Horizontal card types (Bounty, Final Feast, Role) use the same sizes turned on their side
  return landscape ? { cardW: h, cardH: w } : { cardW: w, cardH: h };
}

/** Pixel size for a card of this type at the chosen resolution (honors per-type canvases) */
function cardSizeFor(layout, type, resolution) {
  const canvas = resolveLayout(layout, type || 'Instant').canvas || {};
  return cardSizeForResolution(resolution, (canvas.width || 0) > (canvas.height || 0));
}

/** Copy one PNG onto another at (ox, oy). */
function blitPng(dest, src, ox, oy) {
  const w = Math.min(src.width, dest.width - ox);
  const h = Math.min(src.height, dest.height - oy);
  if (w <= 0 || h <= 0) return;
  for (let y = 0; y < h; y++) {
    const srcStart = (y * src.width) << 2;
    const destStart = ((oy + y) * dest.width + ox) << 2;
    src.data.copy(dest.data, destStart, srcStart, srcStart + (w << 2));
  }
}

/**
 * Stitch individual card PNGs into a TTS grid.
 * Avoids Chromium's black-tile bug on huge single screenshots (e.g. 15k×14k).
 */
/** Rotate a PNG 90° clockwise (used to fit landscape cards into TTS's portrait grid). */
function rotatePng90cw(src) {
  const out = new PNG({ width: src.height, height: src.width });
  for (let dy = 0; dy < out.height; dy++) {
    for (let dx = 0; dx < out.width; dx++) {
      const sx = dy;
      const sy = src.height - 1 - dx;
      const si = (sy * src.width + sx) << 2;
      const di = (dy * out.width + dx) << 2;
      out.data[di] = src.data[si];
      out.data[di + 1] = src.data[si + 1];
      out.data[di + 2] = src.data[si + 2];
      out.data[di + 3] = src.data[si + 3];
    }
  }
  return out;
}

/**
 * `cardW`/`cardH` are the grid cell size. If `rotate` is set, the card buffers are
 * landscape (cardH × cardW) and are turned 90° clockwise to fill each cell.
 */
function stitchSheet(cardBuffers, cols, rows, cardW, cardH, rotate = false) {
  const sheet = new PNG({ width: cols * cardW, height: rows * cardH });
  // TTS empty cells are black
  for (let i = 0; i < sheet.data.length; i += 4) {
    sheet.data[i] = 0;
    sheet.data[i + 1] = 0;
    sheet.data[i + 2] = 0;
    sheet.data[i + 3] = 255;
  }
  for (let i = 0; i < cardBuffers.length; i++) {
    let png = PNG.sync.read(cardBuffers[i]);
    if (rotate) png = rotatePng90cw(png);
    const col = i % cols;
    const row = Math.floor(i / cols);
    blitPng(sheet, png, col * cardW, row * cardH);
  }
  return PNG.sync.write(sheet);
}

/**
 * Smallest TTS grid (2–10 columns × 2–7 rows) that holds `count` cards: fewest empty
 * cells first, then the smallest longest side so the texture stays compact.
 */
export function fitGridFor(count, cellW, cellH) {
  let best = null;
  for (let c = 2; c <= 10; c++) {
    for (let r = 2; r <= 7; r++) {
      if (c * r < count) continue;
      const cells = c * r;
      const longest = Math.max(c * cellW, r * cellH);
      if (!best || cells < best.cells || (cells === best.cells && longest < best.longest)) {
        best = { cols: c, rows: r, cells, longest };
      }
    }
  }
  return { cols: best.cols, rows: best.rows };
}

async function waitForCardAssets(page) {
  await page.evaluate(async () => {
    if (document.fonts?.ready) await document.fonts.ready;
    const imgs = Array.from(document.images || []);
    await Promise.all(
      imgs.map(img =>
        img.complete
          ? Promise.resolve()
          : new Promise(resolve => {
              img.addEventListener('load', resolve, { once: true });
              img.addEventListener('error', resolve, { once: true });
            })
      )
    );
  });
  // Let fit-text + layout settle after fonts/images
  await waitBrief(page, 80);
}

async function renderCardBuffer(page, card, layout, cardW, cardH) {
  await page.evaluate(
    ({ card, layout, cardW, cardH }) => {
      window.renderExportCard(card, layout, cardW, cardH);
    },
    { card, layout, cardW, cardH }
  );
  await waitForCardAssets(page);
  // Re-run fit after fonts (export-render fits on first paint; fonts may change metrics)
  await page.evaluate(() => {
    if (typeof window.fitExportTexts === 'function') {
      const mount = document.getElementById('mount');
      window.fitExportTexts(mount);
    }
  });
  return page.locator('#export-card').screenshot({ type: 'png', omitBackground: false });
}

export async function exportCards({ cards, layout: savedLayout, options, baseUrl }) {
  let layout = savedLayout;
  ensureExports();
  const {
    mode = 'tts', // 'tts' | 'individual'
    resolution = 'high-res',
    cols: reqCols = 10,
    rows: reqRows = 7,
    includeBack = false,
    generateTtsJson = false,
    cardBackPath = null,
    // Pipeline options (scripts/tts-export.js): shrink each sheet's grid to its card count,
    // and write sheets to a custom folder / file prefix instead of exports/tts_sheet_N.png
    fitGrid = false,
    outDir = EXPORTS,
    filePrefix = 'tts_sheet_',
  } = options;
  fs.mkdirSync(outDir, { recursive: true });
  // Tabletop Simulator decks are at most 10 columns × 7 rows
  const cols = Math.max(1, Math.min(10, Number(reqCols) || 10));
  const rows = Math.max(1, Math.min(7, Number(reqRows) || 7));

  // Fill in per-type layouts (Quest / Bounty / Final Feast / Role) for older saved configs
  layout = mergeLayout(layout);

  // Sheets are one orientation: size them from the first card
  const { cardW, cardH } = cardSizeFor(layout, cards[0]?.type, resolution);

  pinPlaywrightBrowsersPath();

  const browser = await chromium.launch({
    headless: true,
    args: [
      // More stable text/layer rasterization for card art
      '--font-render-hinting=none',
      '--disable-lcd-text',
    ],
  });
  const page = await browser.newPage({
    viewport: { width: cardW, height: cardH },
    deviceScaleFactor: 1,
  });

  const results = { files: [], sheets: 0, cards: cards.length, sheetInfo: [] };

  try {
    await page.goto(`${baseUrl}/export-render.html`, { waitUntil: 'networkidle' });

    if (mode === 'individual') {
      for (const card of cards) {
        const size = cardSizeFor(layout, card.type, resolution);
        await page.setViewportSize({ width: size.cardW, height: size.cardH });
        const buf = await renderCardBuffer(page, card, layout, size.cardW, size.cardH);
        const fname = `${card.id}_${card.type || 'Card'}.png`.replace(/[^\w.\-#]+/g, '_');
        const outPath = path.join(EXPORTS, fname);
        fs.writeFileSync(outPath, buf);
        results.files.push(fname);
      }
    } else {
      // TTS grid: screenshot each card (viewport-sized), then stitch.
      // One giant HTML-sheet screenshot blacks out tiles above ~8–10k px.
      // Landscape cards are rotated 90° into portrait cells so the sheet stays within
      // TTS's 10×7 grid and 4096px limit at full resolution.
      const rotateCards = cardW > cardH;
      const cellW = rotateCards ? cardH : cardW;
      const cellH = rotateCards ? cardW : cardH;
      const perSheet = cols * rows;
      const sheetCount = Math.ceil(cards.length / perSheet) || 1;
      results.sheets = sheetCount;

      await page.setViewportSize({ width: cardW, height: cardH });

      for (let s = 0; s < sheetCount; s++) {
        const slice = cards.slice(s * perSheet, (s + 1) * perSheet);
        const buffers = [];
        for (const card of slice) {
          buffers.push(await renderCardBuffer(page, card, layout, cardW, cardH));
        }
        const grid = fitGrid ? fitGridFor(slice.length, cellW, cellH) : { cols, rows };
        const sheetPng = stitchSheet(buffers, grid.cols, grid.rows, cellW, cellH, rotateCards);
        const fname = `${filePrefix}${s + 1}.png`;
        fs.writeFileSync(path.join(outDir, fname), sheetPng);
        results.files.push(fname);
        results.sheetInfo.push({
          file: fname,
          cols: grid.cols,
          rows: grid.rows,
          count: slice.length,
          width: grid.cols * cellW,
          height: grid.rows * cellH,
          rotated: rotateCards,
        });
      }

      if (generateTtsJson) {
        const ttsObj = buildTtsSavedObject(results.files, cards.length, cols, rows, cellW, cellH, includeBack, rotateCards);
        const jsonName = 'tts_deck.json';
        fs.writeFileSync(path.join(EXPORTS, jsonName), JSON.stringify(ttsObj, null, 2));
        results.files.push(jsonName);
      }

      if (includeBack && cardBackPath && fs.existsSync(cardBackPath)) {
        const backName = 'card_back.png';
        fs.copyFileSync(cardBackPath, path.join(EXPORTS, backName));
        results.files.push(backName);
      }
    }
  } finally {
    await browser.close();
  }

  return results;
}

function buildTtsSavedObject(sheetFiles, numCards, cols, rows, cardW, cardH, includeBack, rotated = false) {
  // Minimal TTS Custom Deck Saved Object structure
  const faceUrls = sheetFiles.filter(f => f.endsWith('.png') && f.startsWith('tts_sheet_'));
  return {
    Name: 'DeckCustom',
    Transform: { posX: 0, posY: 1, posZ: 0, rotX: 0, rotY: rotated ? 90 : 180, rotZ: 0, scaleX: 1, scaleY: 1, scaleZ: 1 },
    Nickname: 'Larvae Deck',
    Description: 'Exported from Card Layout Designer',
    DeckIDs: Array.from({ length: numCards }, (_, i) => 100 + i),
    CustomDeck: Object.fromEntries(
      faceUrls.map((f, i) => [
        String(i + 1),
        {
          FaceURL: f, // user replaces with uploaded URL
          BackURL: includeBack ? 'card_back.png' : '',
          NumWidth: cols,
          NumHeight: rows,
          BackIsHidden: true,
          UniqueBack: false,
        },
      ])
    ),
    // Note: TTS needs http(s) URLs; filenames are placeholders for the user to upload
    Date: new Date().toISOString(),
    cardWidth: cardW,
    cardHeight: cardH,
  };
}
