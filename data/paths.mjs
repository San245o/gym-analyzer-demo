import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = dirname(dirname(fileURLToPath(import.meta.url)));

/** The TalkToFit library. Read only: another session may be adding exercises there. */
export function libraryFolder() {
  const places = [
    process.env.TALKTOFIT_DIR,
    join(homedir(), 'Desktop', 'urbanfitt-exercises-3d'),
    join(root, '.talktofit'),
  ].filter(Boolean);
  const found = places.find(place => existsSync(join(place, 'data', 'catalog.json')));
  if (!found) {
    throw new Error(
      'TalkToFit library not found. Clone it into .talktofit (git-ignored):\n' +
        '  git clone --depth 1 https://github.com/cihataykas/talktofit-3d-exercises .talktofit',
    );
  }
  return found;
}

export const files = {
  csv: join(root, 'data', 'source', 'machine-to-3d-exercises.csv'),
  labels: join(root, 'data', 'source', 'gym-prompt-v4.json'),
  names: join(root, 'data', 'source', 'machine-names.json'),
  stations: join(root, 'data', 'source', 'multi-gym.json'),
  bodyweight: join(root, 'data', 'source', 'bodyweight.json'),
  reviewed: join(root, 'data', 'source', 'reviewed.json'),
  descriptions: join(root, 'data', 'source', 'descriptions.json'),
  levels: join(root, 'data', 'source', 'movekit-levels.json'),
  out: join(root, 'data', 'exercises.json'),
};
