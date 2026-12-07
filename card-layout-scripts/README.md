# Card Layout Designer

Local web app for designing, live-previewing, and batch-exporting Melligene larva cards synced from Google Sheets.

## Quick start

```bash
npm install
npm run dev
```

`npm install` also installs Playwright Chromium via the `postinstall` script.

Open **http://localhost:5173**

- Vite frontend: `5173`
- Express API / icons / export: `5174`

## Features

- **Live Google Sheets sync** (public CSV by default; optional `google-credentials.json` for private sheets + Drive icon sync)
- **Visual layout editor** — drag, resize, snap guides, undo/redo, persisted to `layout-config.json`
- **Icon resolution** from parent folder `../`, then `assets/icons/`, then `.cache/icons/`
- **TTS export** — 10×7 sprite sheets (TTS-safe 409×573 or high-res 750×1050) plus optional individual PNGs

## Sheet defaults

| Setting | Value |
|---------|-------|
| Spreadsheet ID | `1gGV1za5x7z5gHSS-H3wuz6lzDPnlsy1OMjGMZSeejc4` |
| Tab | `Larvae` (also Quests, Bounties, Final Feasts, Roles) |

Offline cache is stored in `.cache/<Tab>.csv`.
