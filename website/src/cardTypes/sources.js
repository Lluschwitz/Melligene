/**
 * Sheet tabs the website publishes. Plain JS so scripts/prepare.mjs can read it to
 * snapshot each tab at build time. Each id needs a matching renderer in ./index.js.
 */
export const CARD_SOURCES = [
  { id: 'larvae', label: 'Larvae', tab: 'Larvae' },
  { id: 'quests', label: 'Quests', tab: 'Quests' },
  { id: 'bounties', label: 'Bounties', tab: 'Bounties' },
  { id: 'final-feasts', label: 'Final Feasts', tab: 'Final Feasts' },
  { id: 'roles', label: 'Roles', tab: 'Roles' },
];
