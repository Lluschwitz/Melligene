---
name: update-decks
description: Rebuild Melligene card decks in the live Tabletop Simulator game from the Google Sheet — renders card sheets, uploads them to Steam Cloud, and replaces each deck's art and card descriptions. Use when asked to update, sync, refresh or re-export decks or cards in TTS (e.g. "update Final Feasts", "sync all decks").
---

# Update decks in TTS

One pipeline replaces both the manual sheet uploads and the old "Sync Card Descriptions" object.
Google Sheet → card sheets (PNG) + manifest → Steam Cloud → decks rebuilt in the live TTS game.

Code lives in `card-layout-scripts/`:
- `tts-decks.json` — which decks use the pipeline, resolution, Steam Cloud folder
- `scripts/tts-export.js` (`npm run tts:export`) — render sheets + `manifest.json`
- `scripts/tts-apply.js` (`npm run tts:apply`) — record uploaded URLs, write the Lua to run
- `tts/apply-deck.lua`, `tts/verify-deck.lua` — the Lua those scripts embed data into

## Deck status (KEEP THIS TABLE CURRENT)

Update this table, and `status` in `tts-decks.json`, whenever a deck moves onto the
pipeline or something about a deck changes (name, tag, script, quirks).

| Deck | Sheet tab | Status | Notes |
|---|---|---|---|
| Final Feasts | Final Feasts | ✅ pipeline (2026-12-16) | Sideways. Deck script (snap points) is kept. 9 cards, 3×3 sheet |
| Bounties | Bounties | ✅ pipeline (2026-12-16) | Sideways. Cards tagged `Milestone`. Found by name in setup script. 15 cards, 5×3 |
| Roles | Roles | ✅ pipeline (2026-12-16; new turn-order/starting-honey captions 2026-12-17) | Sideways. Sheet is sorted by starting honey and its Card IDs get reassigned, so compare by `Name`, not Card ID. One role ("Deal with the Devil") has no Card ID. Has a helper column "Starting honey ignoring turn order" that lands in descriptions. 30 cards, 6×5 |
| Quests | Quests | ✅ pipeline (2026-12-16) | Not referenced by any script. 50 cards, 10×5 |
| Larvae | Larvae | ✅ pipeline (2026-12-17) | 274 cards; 4 sheets (10×7 ×3 + 10×7 with 64). Cards tagged `Standard Card`. Found by name in setup + Next Round scripts. Sheet skips "Placeholder" rows. Descriptions include ~20 balancing columns (Honey Cost, Formula Final, Tweak…) and an empty `Name: ()` block; the empty Name renders as "Larva #N". Card IDs get renumbered when cards are inserted, so compare by `Type`+`Effect`, not ID. Watch for `#REF!` in `Cost.` before rebuilding. The only script that reads Larva descriptions (Actions setup) matches player-count phrases only. The data is too big to paste comfortably: load it with `WebRequest` (see "Large decks") |
| Action cards | Actions (4 player) | **out of scope** | Locked loose cards, not a deck. Do not touch until the user says so |

## Steps

Run from `card-layout-scripts/`. TTS must be open with the Melligene game loaded
(`tts_status` → phase `ready`).

1. **Export.** `npm run tts:export -- "<Deck>" ["<Deck>" ...]` (or `--all` for every
   `pipeline` deck). Prints the run folder `exports/tts/<run>/`. Look at each sheet PNG.
2. **Write verify scripts.** `npm run tts:apply -- exports/tts/<run>/manifest.json`
3. **Compare first (read-only).** Read `verify-before-<deck>.lua` and pass its full
   contents to `tts_lua_run`. It reports cards unchanged / changed / added / removed by
   Card ID. Show the user what changed. For a deck's first run on the pipeline, every
   unchanged card must match exactly; if not, stop and work out why.
4. **Back up.** Copy into the run folder the save the user actually loaded — usually
   their manual `TS_Save_<n>.json` in `%USERPROFILE%\Documents\My Games\Tabletop Simulator\Saves`,
   not the newest autosave (autosaves may already hold an unsaved earlier rebuild). Find it
   by checking which save contains the live deck's current CustomDeck key.
5. **Upload.** `tts_cloud_upload` each sheet PNG into folder `Melligene Decks`
   (create it with `tts_cloud_folder-create` if missing). Never delete old cloud files.
   If a sheet PNG is byte-identical (sha256) to one from an earlier run, reuse that run's
   URL from its manifest instead of uploading a duplicate.
6. **Record URLs.** `npm run tts:apply -- <manifest> --url "<sheet file>=<url>" ...`
   This writes `apply-<deck>.lua` and `verify-after-<deck>.lua`.
7. **Rebuild.** Pass the full `apply-<deck>.lua` to `tts_lua_run`. It removes the old deck
   and spawns the new one 3 frames later (spawning on top of it would merge the decks).
8. **Verify.** Run `verify-after-<deck>.lua`: one deck by that name, right count, order,
   descriptions and sheets. Then spawn a locked face-up copy of card 1 off the deck
   (Nickname `TEMP PREVIEW`), capture it with `tts_view_camera` + `tts_view_capture`,
   check art and orientation, and destroy it.
9. **Save only when the user says so.** The user checks the decks in TTS first. Saves are
   named like the others in the Games list: `Melligene MM/DD/YY` (e.g. `Melligene 12/16/26`).
   Nothing is published to the Workshop.
10. **Update the status table above** if a deck moved onto the pipeline.

## Tag graphs (run with every Larvae/Roles update)

Two picture cards next to the rulebook show "Larvae — Tag Frequency" (face) and
"Roles — Tag Frequency" (back). Both cards use one image pair; one lies face up, one face
down. No script references them. Settings live in `tagGraphs` in `tts-decks.json`.

1. Generate: `"../Tag Stats/.venv/Scripts/python.exe" "../Tag Stats/create_tag_graphs.py"`
   (needs matplotlib + Pillow; the `.venv` in `Tag Stats` has them; system Python has no pip).
   It fetches the published sheet CSVs and overwrites the two PNGs in `Tag Stats/`.
2. Upload both PNGs to `Melligene Decks`.
3. In TTS, find every card whose CustomDeck `FaceURL` equals `tagGraphs.liveFaceUrl`.
   For each card, set FaceURL = Larvae graph and BackURL = Roles graph under a fresh
   CustomDeck key, with `CardID = key*100`. Destroy the card and respawn it 3 frames later
   with the same data, so its GUID, position and face-down state stay the same.
4. Write the new URLs into `tagGraphs.liveFaceUrl` / `liveBackUrl`.

## Large decks (Larvae): load the manifest over localhost

Instead of pasting ~185 KB of Lua, let TTS fetch the run's manifest from the designer's API
server (it serves `exports/`): start the designer (`.claude/launch.json` → `card-designer`,
API on :5174), then in Global
`WebRequest.get("http://127.0.0.1:5174/exports/tts/<run>/manifest.json", cb)` and keep the
decoded deck in a Global (e.g. `PIPE_LARVAE`). The mod has a TTS network permission for
`http://127.0.0.1:5174` (granted by the user 2026-12-17, scoped to the "Melligene" mod
fingerprint; a changed mod script asks again — ask the user before allowing it). Check the
fetched data with a checksum computed the same way in Node (djb2 over ASCII chars of each
description, then over the comma-joined hashes) before calling `applyDeck`. `apply-deck.lua`
defines `applyDeck` globally, so after one deck's apply the next call can just run
`applyDeck(PIPE_LARVAE)`.

## Skip what has not changed

- Compare first by full description text (hash multiset), not by Card ID.
- If a deck's descriptions all match and its new sheet PNG is byte-identical (or differs only
  by anti-aliasing noise) to the live sheet's run, don't rebuild or upload it.
- Tag graphs: download the live images (`tagGraphs.liveFaceUrl` / `liveBackUrl`) and
  pixel-compare. The generator reads Google's *published* CSVs, which can lag the sheet by
  minutes or more — if only the totals differ and the deck is newer, keep the live graph.

## Several decks in one run

- Rebuild decks **one per `tts_lua_run` call**, and `tts_wait ready` between them. Each
  rebuild picks the next free CustomDeck key when it runs, but the new deck only exists
  3 frames later; two rebuilds in one call would get the same key and show each other's art.
- After spawning big sheets, TTS can briefly answer `not_ready`; `tts_wait ready` and
  retry (a `not_ready` call did not run).
- Before trusting a sheet, check it for header problems (e.g. a renamed `Card ID`
  column). Columns with a blank header are left out of descriptions.

## What a rebuild keeps and changes

- Kept from the live deck: name, position, rotation, scale, lock, tags, deck script and
  state, back image, sideways setting.
- Every card is copied from the live deck's first card (tags, tooltip-off script,
  sideways), then given its new sheet, slot and description. If a deck ever needs
  different tags per card, `apply-deck.lua` must change first.
- Description format, one block per sheet column in sheet order:
  `Header: (value)` joined by a blank line. Scripts read these, so never change it.
- Card order = sheet row order, first row on top of the face-down deck.
- New sheets get fresh CustomDeck keys (highest in the scene + 1), so they never clash
  with other cards.
- The deck gets a new GUID. Scripts find decks by name, never by GUID — keep it that way.

## Sheets

- Resolution: default `high-res` = 750×1050 per card (user's choice; `mid-res` looked too
  soft). A deck can override it with `"resolution"` in `tts-decks.json`. Options:
  `tts-safe` 409×573, `mid-res` 600×840, `high-res` 750×1050, `ultra-2x` 1500×2100.
- If only the art changed (descriptions identical to the live deck), the rebuild can build
  the manifest data from the live deck's descriptions plus the new sheet URL, instead of
  resending every description.
- `tts_cloud_upload` can fail with "did not return a shared URL". Check `tts_cloud_list`
  for the folder before retrying, so no duplicate is created.
- Each sheet's grid is shrunk to its card count (2–10 columns × 2–7 rows, fewest empty
  cells), so small decks use small textures. Larger decks fill 10×7 sheets, then a fitted
  last sheet.
- Landscape card types are rotated into portrait cells; TTS shows them sideways because
  the deck's `SidewaysCard` is kept.

## Before rebuilding

- Cards from the deck must not be out on the table or in hands/bags: the rebuild only
  replaces the deck. Check for loose cards whose CustomDeck matches the deck's sheets.
- Lua passed to `tts_lua_run` is capped at 256 KB; Larvae (271 descriptions) fits but
  is the largest.
- To avoid sending the deck data three times, the first call (verify-before) can also set
  a Global variable, e.g. `PIPELINE_DATA_<DECK> = DATA`; later calls in the same session
  can use it (functions defined by earlier calls, like `verifyDeck`, persist too). Clear
  it at the end. It is lost if TTS restarts or the game reloads.
