import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { chromium } from 'playwright';
import { PNG } from 'pngjs';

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

function cardSizeForResolution(resolution) {
  switch (resolution) {
    case 'tts-safe':
      return { cardW: 409, cardH: 573 };
    case 'ultra-2x':
      return { cardW: 1500, cardH: 2100 };
    case 'ultra-3x':
      return { cardW: 2250, cardH: 3150 };
    case 'high-res':
    default:
      return { cardW: 750, cardH: 1050 };
  }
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
function stitchSheet(cardBuffers, cols, rows, cardW, cardH) {
  const sheet = new PNG({ width: cols * cardW, height: rows * cardH });
  // TTS empty cells are black
  for (let i = 0; i < sheet.data.length; i += 4) {
    sheet.data[i] = 0;
    sheet.data[i + 1] = 0;
    sheet.data[i + 2] = 0;
    sheet.data[i + 3] = 255;
  }
  for (let i = 0; i < cardBuffers.length; i++) {
    const png = PNG.sync.read(cardBuffers[i]);
    const col = i % cols;
    const row = Math.floor(i / cols);
    blitPng(sheet, png, col * cardW, row * cardH);
  }
  return PNG.sync.write(sheet);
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

export async function exportCards({ cards, layout, options, baseUrl }) {
  ensureExports();
  const {
    mode = 'tts', // 'tts' | 'individual'
    resolution = 'high-res',
    cols = 10,
    rows = 7,
    includeBack = false,
    generateTtsJson = false,
    cardBackPath = null,
  } = options;

  const { cardW, cardH } = cardSizeForResolution(resolution);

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

  const results = { files: [], sheets: 0, cards: cards.length };

  try {
    await page.goto(`${baseUrl}/export-render.html`, { waitUntil: 'networkidle' });

    if (mode === 'individual') {
      for (const card of cards) {
        await page.setViewportSize({ width: cardW, height: cardH });
        const buf = await renderCardBuffer(page, card, layout, cardW, cardH);
        const fname = `${card.id}_${card.type || 'Card'}.png`.replace(/[^\w.\-#]+/g, '_');
        const outPath = path.join(EXPORTS, fname);
        fs.writeFileSync(outPath, buf);
        results.files.push(fname);
      }
    } else {
      // TTS grid: screenshot each card (viewport-sized), then stitch.
      // One giant HTML-sheet screenshot blacks out tiles above ~8–10k px.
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
        const sheetPng = stitchSheet(buffers, cols, rows, cardW, cardH);
        const fname = `tts_sheet_${s + 1}.png`;
        fs.writeFileSync(path.join(EXPORTS, fname), sheetPng);
        results.files.push(fname);
      }

      if (generateTtsJson) {
        const ttsObj = buildTtsSavedObject(results.files, cards.length, cols, rows, cardW, cardH, includeBack);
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

function buildTtsSavedObject(sheetFiles, numCards, cols, rows, cardW, cardH, includeBack) {
  // Minimal TTS Custom Deck Saved Object structure
  const faceUrls = sheetFiles.filter(f => f.endsWith('.png') && f.startsWith('tts_sheet_'));
  return {
    Name: 'DeckCustom',
    Transform: { posX: 0, posY: 1, posZ: 0, rotX: 0, rotY: 180, rotZ: 0, scaleX: 1, scaleY: 1, scaleZ: 1 },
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
