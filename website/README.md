# Melligene card website

Public, filterable card gallery hosted on [GitHub Pages](https://lluschwitz.github.io/Melligene/). It renders cards with the same
`Card` component and `layout-config.json` as `card-layout-scripts`, so layout changes made
in the designer show up here after they're committed.

## How data stays current

- Every page load fetches the Google Sheet live (CSV export of the tab, all rows,
  ignoring any filter someone left on in the sheet). Sheet edits appear on the next refresh,
  with no rebuild needed.
- Each build also bakes a snapshot of the sheet into `data/`. It renders instantly and
  stays up if Google is unreachable. A GitHub Action rebuilds nightly to keep it fresh.
- The sheet must stay shared as **Anyone with the link → Viewer**.

## One-time setup

1. Make the `Melligene` repo public (Settings → General → Danger Zone → Change visibility).
2. Settings → Pages → Build and deployment → Source: **GitHub Actions**.
3. Push to `main`. The *Deploy card website* workflow publishes to
   `https://lluschwitz.github.io/Melligene/`.

To rebuild by hand: Actions → *Deploy card website* → Run workflow.

## Embedding in Google Sites

Edit the page → Insert → Embed → **By URL** → paste the Pages URL → Insert, then drag
the embed box as tall as the page allows. Inside an iframe the site shows a compact header
and an "Open full page ↗" link. Filtered views are shareable via the full-page URL
(e.g. `?type=Income&tag=Quest&sort=cost`).

## Local development

```bash
cd website
npm install
npm run dev      # http://localhost:5180
npm run build    # outputs dist/
```

`npm run dev` / `build` first run `scripts/prepare.mjs`, which copies the icon PNGs from
the repo root into `public/icons/` and snapshots the sheet into `public/data/`. Both
folders are generated, so don't commit them.

## Adding another card type (Quests, Roles, …)

1. Add the tab to `CARD_SOURCES` in `src/cardTypes/sources.js` (its gid must be in
   `TAB_GIDS` in `card-layout-scripts/src/lib/sheetData.js`).
2. Create `src/cardTypes/<type>.jsx` modeled on `larvae.jsx`: a `render(card)` function,
   `searchText`, `filters` (`chips` / `range` / `select`) and `sorts`.
3. Register it in `src/cardTypes/index.js`. Deck tabs appear automatically once there
   is more than one.
