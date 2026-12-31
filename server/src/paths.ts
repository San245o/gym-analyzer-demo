import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
export const playerFolder = join(root, 'player', 'dist');

/** The 3D files of the TalkToFit library, or null when they are not on this PC. */
export function threeDFolder(): string | null {
  const places = [process.env.TALKTOFIT_DIR, join(homedir(), 'Desktop', 'urbanfitt-exercises-3d'), join(root, '.talktofit')];
  for (const place of places) {
    if (place && existsSync(join(place, 'data', 'catalog.json'))) return join(place, 'data');
  }
  return null;
}
