/**
 * Google Sheet source + CSV → card parsing. Pure JS (no Node / DOM APIs) so it is
 * shared by the designer server and the public card website.
 */

export const DEFAULT_SHEET_ID = '1gGV1za5x7z5gHSS-H3wuz6lzDPnlsy1OMjGMZSeejc4';
export const DEFAULT_TAB = 'Larvae';
export const KNOWN_TABS = ['Larvae', 'Quests', 'Bounties', 'Final Feasts', 'Roles'];

/**
 * Tab gids (the `gid=` in the sheet URL). The gid export endpoint returns every row;
 * the gviz endpoint silently drops rows hidden by an active filter in the sheet.
 */
export const TAB_GIDS = {
  Larvae: '1030132247',
  Quests: '1131554357',
  Bounties: '885211051',
  'Final Feasts': '640744128',
  Roles: '1351474620',
};

export function publicCsvUrl(sheetId = DEFAULT_SHEET_ID, tab = DEFAULT_TAB) {
  const gid = sheetId === DEFAULT_SHEET_ID ? TAB_GIDS[tab] : null;
  if (gid) return `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv&gid=${gid}`;
  return `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(tab)}`;
}

export function parseCsv(text) {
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

export function rowsToCards(rows) {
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
    obj.category = obj['Category'] || obj['Card Type'] || '';
    cards.push(obj);
  }
  return cards;
}

export function csvToCards(text) {
  return rowsToCards(parseCsv(text));
}
