import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

export const REQUIRED_ICONS = [
  'Bee.png',
  'Beekeeper.png',
  'Bonus Hex icon.png',
  'Bounty.png',
  'Brood Nest Icon.png',
  'discount icon.png',
  'Final Feast icon.png',
  'Honey Pot.png',
  'Honey.png',
  'Income Larva.png',
  'Instant Larva.png',
  'Larva.png',
  'Passive Larva.png',
  'Queen Bee.png',
  'Quest.png',
  'recycle icon.png',
  'role.png',
  'Royal Jelly.png',
  'Starvation Token.png',
  'Swarm.png',
];

export function getSearchDirs(iconsDir) {
  const dirs = [];
  const configured = iconsDir || '../';
  dirs.push(path.resolve(ROOT, configured));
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
