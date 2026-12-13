import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

export const REQUIRED_ICONS = [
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

export function getSearchDirs(iconsDir) {
  const dirs = [];
  const configured = iconsDir || '../';
  dirs.push(path.resolve(ROOT, configured));
  // Board-object art (e.g. the Final Feast "Bee Spot") lives in a subfolder of the icons dir
  dirs.push(path.resolve(ROOT, configured, 'Object Spots'));
  dirs.push(path.join(ROOT, 'assets', 'icons'));
  dirs.push(path.join(ROOT, '.cache', 'icons'));
  return dirs;
}

export function resolveIcon(filename, iconsDir) {
  for (const dir of getSearchDirs(iconsDir)) {
    const p = path.join(dir, filename);
    if (fs.existsSync(p) && fs.statSync(p).isFile()) return p;
  }
  return null;
}

export function getIconStatus(iconsDir) {
  return REQUIRED_ICONS.map(name => {
    const resolved = resolveIcon(name, iconsDir);
    return { name, found: !!resolved, path: resolved };
  });
}

export function resolveArt(filename) {
  if (!filename) return null;
  const p = path.join(ROOT, 'assets', 'art', filename);
  if (fs.existsSync(p)) return p;
  // Also check parent dir for shared art like Instant Larva.png etc
  const parent = path.resolve(ROOT, '..', filename);
  if (fs.existsSync(parent)) return parent;
  return null;
}
