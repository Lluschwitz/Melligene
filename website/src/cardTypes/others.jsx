/**
 * Quests, Bounties, Final Feasts and Roles. Each deck is a single card type with its
 * own layout variant (see `layout.variants` in layout-config.json).
 */
import {
  HoneyIcon,
  RoyalJellyIcon,
  TagOption,
  byNumber,
  byText,
  idSort,
  joinSearch,
  leadingNumber,
  playerCountFilter,
  singleTypeDeck,
} from './common.jsx';

const royalJelly = c => leadingNumber(c.royalJelly);
const honey = c => leadingNumber(c.cost);

const royalJellyFilter = {
  key: 'rj',
  label: 'Royal Jelly',
  kind: 'range',
  value: royalJelly,
  Icon: RoyalJellyIcon,
};

const royalJellySort = { value: 'rj', label: 'Royal Jelly', compare: byNumber(royalJelly) };

export const quests = {
  ...singleTypeDeck('Quest'),
  searchText: c => joinSearch(c.id, `#${c.id}`, c.name, c.effect, c.royalJelly, c.playerCount),
  filters: [royalJellyFilter, playerCountFilter],
  sorts: [idSort, royalJellySort],
};

export const bounties = {
  ...singleTypeDeck('Bounty'),
  searchText: c => joinSearch(c.id, `#${c.id}`, c.name, c.effect, c.royalJelly, c.tag1, c.tag2, c.playerCount),
  filters: [
    { key: 'synergy', label: 'Synergy', kind: 'chips', values: c => [c.tag1, c.tag2], Option: TagOption },
    royalJellyFilter,
    playerCountFilter,
  ],
  sorts: [idSort, royalJellySort],
};

export const finalFeasts = {
  ...singleTypeDeck('Final Feast'),
  searchText: c => joinSearch(c.id, `#${c.id}`, c.name, c.category, c.scoring1, c.static1, c.scoring2, c.static2),
  filters: [{ key: 'scores', label: 'Scores per', kind: 'chips', values: c => [c.category], Option: TagOption }],
  sorts: [idSort, { value: 'scores', label: 'Scores per', compare: byText(c => c.category) }],
};

const EXPERIENCE_ORDER = ['Never Played', 'Played Before'];

export const roles = {
  ...singleTypeDeck('Role'),
  searchText: c => joinSearch(c.id, `#${c.id}`, c.name, c.effect, c.tag1, c.cost, c.requirementIcons),
  filters: [
    {
      key: 'exp',
      label: 'Experience level',
      kind: 'chips',
      values: c => [c.requirementIcons],
      order: EXPERIENCE_ORDER,
    },
    { key: 'tag', label: 'Tag', kind: 'chips', values: c => [c.tag1], Option: TagOption },
    { key: 'honey', label: 'Starting Honey', kind: 'range', value: honey, Icon: HoneyIcon },
  ],
  sorts: [
    idSort,
    { value: 'honey', label: 'Starting Honey', compare: byNumber(honey) },
    { value: 'name', label: 'Name', compare: byText(c => c.name) },
  ],
};
