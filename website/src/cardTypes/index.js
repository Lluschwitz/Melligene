import { CARD_SOURCES } from './sources.js';
import { larvae } from './larvae.jsx';

/**
 * Renderer + filter definitions per deck. To publish another card type:
 *  1. add its tab to CARD_SOURCES in ./sources.js
 *  2. write a module like ./larvae.jsx and register it here
 */
const DEFINITIONS = { larvae };

export const DECKS = CARD_SOURCES.filter(s => DEFINITIONS[s.id]).map(s => ({ ...s, ...DEFINITIONS[s.id] }));
