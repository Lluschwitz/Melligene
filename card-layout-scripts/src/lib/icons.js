/** Icon filename ↔ token maps and helpers */

/** Parenthesized tokens used in effect / field text */
export const EFFECT_TOKENS = {
  Bee: 'Bee.png',
  Bees: 'Bee.png',
  '(Bonus Hex)': 'Bonus Hex icon.png',
  '(Bonus Hexes)': 'Bonus Hex icon.png',
  '(Bounty)': 'Bounty.png',
  '(Brood Nest)': 'Brood Nest Icon.png',
  '(Discount)': 'discount icon.png',
  '(Final Feast)': 'Final Feast icon.png',
  "(Pots o' Honey)": 'Honey Pot.png',
  "(Pot o' Honey)": 'Honey Pot.png',
  '(Pot)': 'Honey Pot.png',
  '(Honey)': 'Honey.png',
  '(Income Larva)': 'Income Larva.png',
  '(Instant Larva)': 'Instant Larva.png',
  '(Larva)': 'Larva.png',
  '(Passive Larva)': 'Passive Larva.png',
  '(Queen Bee)': 'Queen Bee.png',
  '(Quest)': 'Quest.png',
  '(Recycle)': 'recycle icon.png',
  '(Role)': 'role.png',
  '(Royal Jelly)': 'Royal Jelly.png',
  '(Starvation Token)': 'Starvation Token.png',
  '(Swarm)': 'Swarm.png',
};

/**
 * "<Name> Tag" phrases → tag icons. Matched case-insensitively, plural ("Tags") included,
 * and always tried before the shorter tokens below so "Bee Tag" never becomes Bee icon + "Tag".
 */
export const TAG_ICON_TOKENS = [
  { token: 'Bee Tag', file: 'Bee Tag.png', ci: true },
  { token: 'Beekeeper Tag', file: 'Beekeeper Tag.png', ci: true },
  { token: 'Brood Nest Tag', file: 'Brood Nest Tag.png', ci: true },
  { token: 'Discount Tag', file: 'Discount Tag.png', ci: true },
  { token: 'Honeypot Tag', file: 'Honeypot Tag.png', ci: true },
  { token: 'Honey Pot Tag', file: 'Honeypot Tag.png', ci: true },
  { token: 'Quest Tag', file: 'Quest Tag.png', ci: true },
  { token: 'Recycle Tag', file: 'Recycle Tag.png', ci: true },
  // Plain "tag(s)": shorter than every phrase above, so those always win
  { token: 'Generic Tag', file: 'Generic Tag.png', ci: true },
  { token: 'Tag', file: 'Generic Tag.png', ci: true },
];

/**
 * Bare (and parenthesized) phrases replaced with icons in effect / body text.
 * Longer phrases first. Includes plurals and Honey Pot spelling variants.
 */
export const INLINE_TEXT_TOKENS = [
  ...TAG_ICON_TOKENS,
  { token: 'Starvation Tokens', file: 'Starvation Token.png' },
  { token: 'Starvation Token', file: 'Starvation Token.png' },
  { token: '(Starvation Token)', file: 'Starvation Token.png' },
  { token: "(Pots o' Honey)", file: 'Honey Pot.png' },
  { token: "(Pot o' Honeys)", file: 'Honey Pot.png' },
  { token: "(Pot o' Honey)", file: 'Honey Pot.png' },
  { token: "Pots o' Honey", file: 'Honey Pot.png' },
  { token: "Pot o' Honeys", file: 'Honey Pot.png' },
  { token: "Pot o' Honey", file: 'Honey Pot.png' },
  { token: 'HoneyPots', file: 'Honey Pot.png' },
  { token: 'HoneyPot', file: 'Honey Pot.png' },
  { token: 'Honey Pots', file: 'Honey Pot.png' },
  { token: 'Honey Pot', file: 'Honey Pot.png' },
  { token: '(Pot)', file: 'Honey Pot.png' },
  { token: '(Bonus Hexes)', file: 'Bonus Hex icon.png' },
  { token: '(Bonus Hex)', file: 'Bonus Hex icon.png' },
  { token: 'Bonus Hexes', file: 'Bonus Hex icon.png' },
  { token: 'Bonus Hex', file: 'Bonus Hex icon.png' },
  { token: '(Brood Nest)', file: 'Brood Nest Icon.png' },
  { token: 'Brood Nest', file: 'Brood Nest Icon.png' },
  { token: '(Final Feast)', file: 'Final Feast icon.png' },
  { token: 'Final Feast', file: 'Final Feast icon.png' },
  { token: '(Queen Bee)', file: 'Queen Bee.png' },
  { token: 'Queen', file: 'Queen Bee.png' },
  { token: '(Royal Jelly)', file: 'Royal Jelly.png' },
  { token: 'Royal Jelly', file: 'Royal Jelly.png' },
  { token: '(Income Larva)', file: 'Income Larva.png' },
  { token: 'Income Larva', file: 'Income Larva.png' },
  { token: '(Instant Larva)', file: 'Instant Larva.png' },
  { token: 'Instant Larva', file: 'Instant Larva.png' },
  { token: '(Passive Larva)', file: 'Passive Larva.png' },
  { token: 'Passive Larva', file: 'Passive Larva.png' },
  { token: 'Beekeepers', file: 'Beekeeper.png' },
  { token: 'Beekeeper', file: 'Beekeeper.png' },
  { token: '(Discount)', file: 'discount icon.png' },
  { token: 'Discount', file: 'discount icon.png' },
  { token: '(Bounty)', file: 'Bounty.png' },
  { token: 'Bounty', file: 'Bounty.png' },
  { token: 'Bounties', file: 'Bounty.png' },
  { token: '(Quest)', file: 'Quest.png' },
  { token: 'Quests', file: 'Quest.png' },
  { token: 'Quest', file: 'Quest.png' },
  { token: '(Recycle)', file: 'recycle icon.png' },
  { token: 'Recycle', file: 'recycle icon.png' },
  { token: '(Role)', file: 'role.png' },
  { token: 'Role', file: 'role.png' },
  { token: '(Swarm)', file: 'Swarm.png' },
  { token: 'Swarms', file: 'Swarm.png' },
  { token: 'Swarm', file: 'Swarm.png' },
  { token: '(Honey)', file: 'Honey.png' },
  { token: 'Bees', file: 'Bee.png' },
  { token: 'Bee', file: 'Bee.png' },
  { token: '(Larva)', file: 'Larva.png' },
  { token: 'Larvae', file: 'Larva.png' },
];

/** Longer phrases first so "Beekeepers" / "Royal Jelly" win over shorter matches */
export const FIELD_TOKENS = [
  ...TAG_ICON_TOKENS,
  { token: 'Starvation Tokens', file: 'Starvation Token.png' },
  { token: 'Starvation Token', file: 'Starvation Token.png' },
  { token: '(Starvation Token)', file: 'Starvation Token.png' },
  { token: "(Pots o' Honey)", file: 'Honey Pot.png' },
  { token: "(Pot o' Honey)", file: 'Honey Pot.png' },
  { token: "Pots o' Honey", file: 'Honey Pot.png' },
  { token: "Pot o' Honey", file: 'Honey Pot.png' },
  { token: 'HoneyPots', file: 'Honey Pot.png' },
  { token: 'HoneyPot', file: 'Honey Pot.png' },
  { token: 'Honey Pots', file: 'Honey Pot.png' },
  { token: 'Honey Pot', file: 'Honey Pot.png' },
  { token: '(Pot)', file: 'Honey Pot.png' },
  { token: '(Bonus Hexes)', file: 'Bonus Hex icon.png' },
  { token: '(Bonus Hex)', file: 'Bonus Hex icon.png' },
  { token: 'Bonus Hexes', file: 'Bonus Hex icon.png' },
  { token: 'Bonus Hex', file: 'Bonus Hex icon.png' },
  { token: '(Brood Nest)', file: 'Brood Nest Icon.png' },
  { token: 'Brood Nest', file: 'Brood Nest Icon.png' },
  { token: '(Final Feast)', file: 'Final Feast icon.png' },
  { token: 'Final Feast', file: 'Final Feast icon.png' },
  { token: '(Queen Bee)', file: 'Queen Bee.png' },
  { token: 'Queen', file: 'Queen Bee.png' },

  { token: '(Royal Jelly)', file: 'Royal Jelly.png' },
  { token: 'Royal Jelly', file: 'Royal Jelly.png' },
  { token: '(Income Larva)', file: 'Income Larva.png' },
  { token: 'Income Larva', file: 'Income Larva.png' },
  { token: '(Instant Larva)', file: 'Instant Larva.png' },
  { token: 'Instant Larva', file: 'Instant Larva.png' },
  { token: '(Passive Larva)', file: 'Passive Larva.png' },
  { token: 'Passive Larva', file: 'Passive Larva.png' },
  { token: 'Beekeepers', file: 'Beekeeper.png' },
  { token: 'Beekeeper', file: 'Beekeeper.png' },
  { token: '(Discount)', file: 'discount icon.png' },
  { token: 'Discount', file: 'discount icon.png' },
  { token: 'Starvation', file: 'Starvation Token.png' },
  { token: '(Bounty)', file: 'Bounty.png' },
  { token: 'Bounty', file: 'Bounty.png' },
  { token: 'Bounties', file: 'Bounty.png' },
  { token: '(Quest)', file: 'Quest.png' },
  { token: 'Quests', file: 'Quest.png' },
  { token: 'Quest', file: 'Quest.png' },
  { token: '(Recycle)', file: 'recycle icon.png' },
  { token: 'Recycle', file: 'recycle icon.png' },
  { token: '(Role)', file: 'role.png' },
  { token: 'Role', file: 'role.png' },
  { token: '(Swarm)', file: 'Swarm.png' },
  { token: 'Swarms', file: 'Swarm.png' },
  { token: 'Swarm', file: 'Swarm.png' },
  { token: '(Honey)', file: 'Honey.png' },
  { token: 'Bees', file: 'Bee.png' },
  { token: 'Bee', file: 'Bee.png' },
  { token: '(Larva)', file: 'Larva.png' },
  { token: 'Larvae', file: 'Larva.png' },
];

export const ALL_ICON_FILES = [
  'Bee.png',
  'Bee Spot.png',
  'Bee Tag.png',
  'Beekeeper.png',
  'Beekeeper Tag.png',
  'Bonus Hex icon.png',
  'Bounty.png',
  'Brood Nest Icon.png',
  'Brood Nest Tag.png',
  'discount icon.png',
  'Discount Tag.png',
  'Final Feast icon.png',
  'Generic Tag.png',
  'Honey Pot.png',
  'Honey.png',
  'Honeypot Tag.png',
  'Income Larva.png',
  'Instant Larva.png',
  'Larva.png',
  'Passive Larva.png',
  'Queen Bee.png',
  'Quest.png',
  'Quest Tag.png',
  'recycle icon.png',
  'Recycle Tag.png',
  'role.png',
  'Royal Jelly.png',
  'Starvation Token.png',
  'Swarm.png',
];

/** The public card website serves icons from a relative folder instead of the dev server */
const ICON_BASE = import.meta.env.VITE_ICON_BASE || '/icons/';

export function iconUrl(filename) {
  if (!filename) return '';
  return `${ICON_BASE}${encodeURIComponent(filename)}`;
}

export function typeEmblem(type) {
  const t = (type || '').trim();
  if (t === 'Instant') return 'Instant Larva.png';
  if (t === 'Passive') return 'Passive Larva.png';
  if (t === 'Income') return 'Income Larva.png';
  if (t === 'Quest') return 'Quest.png';
  if (t === 'Role') return 'role.png';
  if (t === 'Bounty') return 'Bounty.png';
  if (t === 'Final Feast') return 'Final Feast icon.png';
  // No dedicated action emblem in the icon set; leave empty for now.
  // if (t === 'Action') return '...';
  return null;
}

export function artUrl(filename) {
  if (!filename) return '';
  return `/art/${encodeURIComponent(filename)}`;
}
