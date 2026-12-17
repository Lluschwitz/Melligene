/**
 * Google Sheet source + CSV → card parsing. Pure JS (no Node / DOM APIs) so it is
 * shared by the designer server and the public card website.
 */

export const DEFAULT_SHEET_ID = '1gGV1za5x7z5gHSS-H3wuz6lzDPnlsy1OMjGMZSeejc4';
export const DEFAULT_TAB = 'Larvae';

export const KNOWN_TABS = [
  'Larvae',
  'Quests',
  'Bounties',
  'Final Feasts',
  'Roles',
  // Sheet tab name as shown in Google Sheets
  'Actions (4 player)',
];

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
  'Actions (4 player)': '348787314',
};

export function publicCsvUrl(sheetId = DEFAULT_SHEET_ID, tab = DEFAULT_TAB) {
  const gid = sheetId === DEFAULT_SHEET_ID ? TAB_GIDS[tab] : null;
  if (gid) {
    return `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv&gid=${gid}`;
  }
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
      if (c === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (c === '"') {
        inQuotes = false;
      } else {
        cell += c;
      }
    } else {
      if (c === '"') inQuotes = true;
      else if (c === ',') {
        row.push(cell);
        cell = '';
      } else if (c === '\n' || (c === '\r' && next === '\n')) {
        if (c === '\r') i++;
        row.push(cell);
        cell = '';
        if (row.some(v => v.trim() !== '')) rows.push(row);
        row = [];
      } else if (c !== '\r') {
        cell += c;
      }
    }
  }

  if (cell.length || row.length) {
    row.push(cell);
    if (row.some(v => v.trim() !== '')) rows.push(row);
  }

  return rows;
}

function anyNonEmpty(obj, keys) {
  for (const k of keys) {
    const v = obj[k];
    if (v != null && String(v).trim() !== '') return true;
  }
  return false;
}

function shortLine(s, max = 30) {
  const v = String(s ?? '').trim();
  if (!v) return '';
  const line = v.split('\n')[0].trim();
  if (line.length <= max) return line;
  return `${line.slice(0, max - 1)}…`;
}

/**
 * Convert a Google Sheets CSV export into generic card objects.
 *
 * The sheet uses different column layouts per tab, so we normalize per-tab here.
 * Keep `Larvae` mapping as-is so current layout work doesn't regress.
 */
export function rowsToCards(rows, { tab = DEFAULT_TAB, includeRaw = false } = {}) {
  return rowsToCardsInner(rows, { tab, includeRaw });
}

function rowsToCardsInner(rows, { tab, includeRaw }) {
  if (!rows.length) return [];
  const headers = rows[0].map(h => h.trim());
  const cards = [];
  const normalizedTab = tab || DEFAULT_TAB;

  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    const obj = {};

    headers.forEach((h, idx) => {
      if (h) obj[h] = (r[idx] ?? '').trim();
    });

    // Skip blank trailing rows
    if (
      !anyNonEmpty(obj, [
        'Card ID',
        'Type',
        'Action',
        'Name',
        'Requirement',
        'Effect',
        'Royal Jelly',
        'Image',
        'Category',
        'Honey',
      ])
    ) {
      continue;
    }

    // Base (filled differently per tab)
    const base = {
      id: obj['Card ID'] || '',
      type: obj['Type'] || '',
      name: obj['Name'] || '',
      effect: obj['Effect'] || '',
      flavor: obj['Flavor'] || obj['Flavor Text'] || '',
      cost: obj['Cost'] || '',
      royalJelly: obj['Royal Jelly'] || '',
      requirementIcons: obj['Requirement Icons'] || '',
      tag1: obj['Tag 1'] || '',
      tag2: obj['Tag 2'] || '',
      image: obj['Image'] || '',
      playerCount: obj['Player Count'] || '',
      jackCost: obj['Jack Cost'] || '',
      cardType: obj['Card Type'] || '',
      category: obj['Category'] || obj['Card Type'] || '',
      // Final Feast scoring (blank for every other card type)
      scoring1: '',
      static1: '',
      scoring2: '',
      static2: '',
    };
    // Every column of the original row, in sheet order (used for TTS card descriptions)
    if (includeRaw) base.raw = rows[0].map((h, idx) => [h, r[idx] ?? '']);

    if (normalizedTab === 'Larvae') {
      // Skip unfinished larvae whose effect is just "Placeholder" / "Income: Placeholder"
      if (/^(?:[a-z]+\s*:\s*)?placeholder\.?$/i.test((obj['Effect'] || '').trim())) continue;
      // Requirement comes from the "Requirements Icons" column ("None" means no requirement)
      const rawReq = (obj['Requirements Icons'] ?? obj['Requirement Icons'] ?? '').trim();
      const larvaRequirement = /^none$/i.test(rawReq) ? '' : rawReq;
      cards.push({
        ...base,
        id: obj['Card ID'] || '',
        type: obj['Type'] || '',
        name: obj['Name'] || (obj['Card ID'] ? `Larva #${obj['Card ID']}` : ''),
        effect: obj['Effect'] || '',
        flavor: obj['Flavor'] || obj['Flavor Text'] || '',
        cost: obj['Cost'] || '',
        royalJelly: obj['Royal Jelly'] || '',
        requirementIcons: larvaRequirement,
        tag1: obj['Tag 1'] || '',
        tag2: obj['Tag 2'] || '',
        image: obj['Image'] || '',
        playerCount: obj['Player Count'] || '',
        jackCost: obj['Jack Cost'] || '',
        cardType: obj['Card Type'] || '',
        category: obj['Category'] || obj['Card Type'] || '',
      });
      continue;
    }

    if (normalizedTab === 'Quests') {
      const id = obj['Card ID'] || '';
      cards.push({
        ...base,
        id,
        type: 'Quest',
        name: obj['Name'] || (id ? `Quest #${id}` : 'Quest'),
        effect: obj['Requirement'] || '',
        flavor: '',
        cost: '',
        royalJelly: obj['Royal Jelly'] || '',
        requirementIcons: '',
        tag1: '',
        tag2: '',
        image: obj['Image'] || '',
        playerCount: obj['Player Count'] || '',
        jackCost: '',
        cardType: 'Quest',
        category: 'Quest',
      });
      continue;
    }

    if (normalizedTab === 'Bounties') {
      const id = obj['Card ID'] || '';
      cards.push({
        ...base,
        id,
        type: 'Bounty',
        name: obj['Name'] || (id ? `Bounty #${id}` : 'Bounty'),
        effect: obj['Requirement'] || '',
        flavor: '',
        cost: '',
        royalJelly: obj['Royal Jelly'] || '',
        requirementIcons: '',
        tag1: obj['Limited Synergy'] || '',
        tag2: obj['Limited Synergy 2'] || '',
        image: obj['Image'] || '',
        playerCount: obj['Player Count'] || '',
        jackCost: '',
        cardType: 'Bounty',
        category: 'Bounty',
      });
      continue;
    }

    if (normalizedTab === 'Final Feasts') {
      const id = obj['Card ID'] || '';

      cards.push({
        ...base,
        id,
        type: 'Final Feast',
        name: obj['Name'] || (id ? `Final Feast #${id}` : 'Final Feast'),
        // What is being counted, e.g. "Per Bee" — the big line under the name
        effect: obj['Category'] || '',
        // No flavor text on Final Feasts for now
        flavor: '',
        cost: '',
        royalJelly: '',
        requirementIcons: '',
        // The Category also picks the "per <icon>" shown next to each score
        tag1: obj['Category'] || '',
        tag2: '',
        image: obj['Image'] || '',
        playerCount: '',
        jackCost: '',
        cardType: 'Final Feast',
        category: obj['Category'] || 'Final Feast',
        scoring1: obj['Scoring for 1st'] || '',
        static1: obj['Static 1st'] || '',
        scoring2: obj['Scoring for 2nd'] || '',
        static2: obj['Static 2nd'] || '',
      });
      continue;
    }

    if (normalizedTab === 'Roles') {
      const id = obj['Card ID'] || '';
      cards.push({
        ...base,
        id,
        type: 'Role',
        name: obj['Name'] || (id ? `Role #${id}` : 'Role'),
        effect: obj['Effect'] || '',
        flavor: '',
        cost: obj['Honey'] || '',
        royalJelly: '',
        requirementIcons: obj['Experience Level'] || '',
        tag1: obj['Tag 1'] || '',
        tag2: '',
        image: obj['Image'] || '',
        playerCount: '',
        jackCost: '',
        cardType: 'Role',
        category: obj['Category'] || 'Role',
      });
      continue;
    }

    if (normalizedTab === 'Actions (4 player)') {
      const actionText = obj['Action'] || '';
      const id = String(i); // no Card ID in this tab
      cards.push({
        ...base,
        id,
        type: 'Action',
        name: shortLine(actionText, 26) || 'Action',
        effect: actionText,
        flavor: obj['Subtext'] || '',
        cost: '',
        royalJelly: '',
        requirementIcons: obj['Timing'] || '',
        tag1: '',
        tag2: '',
        image: obj['Image'] || '',
        playerCount: '',
        jackCost: '',
        cardType: 'Action',
        category: 'Action',
      });
      continue;
    }

    // Unknown tab fallback: best-effort
    const fallbackId = obj['Card ID'] || '';
    cards.push({
      ...base,
      id: fallbackId,
      name: obj['Name'] || (fallbackId ? `Larva #${fallbackId}` : ''),
      type: obj['Type'] || '',
    });
  }

  return cards;
}

export function csvToCards(text, { tab = DEFAULT_TAB } = {}) {
  return rowsToCards(parseCsv(text), { tab });
}
