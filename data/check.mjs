/** Fails when the exercise data and the 3D library do not fit together: yarn data:check */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { files, libraryFolder } from './paths.mjs';
import { readRows } from './csv.mjs';
import { BODY_PARTS, LEVELS } from './rules.mjs';

export function findProblems({ labels, names, rows, exercises, library }) {
  const problems = [];
  const known = new Set(labels.filter(label => label !== 'other'));
  const has = path => existsSync(join(library, 'data', path));

  for (const label of new Set([...rows.map(r => r.machine), ...exercises.flatMap(e => e.machines)])) {
    if (!known.has(label)) problems.push(`unknown machine label: ${label}`);
  }
  for (const label of new Set([...known, ...Object.keys(names)])) {
    if (!names[label]) problems.push(`machine without a name: ${label}`);
    if (!known.has(label)) problems.push(`name without a machine: ${label}`);
  }
  for (const label of known) {
    if (!exercises.some(e => e.machines.includes(label))) {
      problems.push(`machine without exercises: ${label}`);
    }
  }
  const listed = new Set(exercises.map(e => e.id));
  if (listed.size !== exercises.length) problems.push('an exercise id is listed twice');
  for (const row of rows) {
    if (row.animation_id && !listed.has(row.animation_id))
      problems.push(`in the CSV but not in exercises.json: ${row.animation_id}`);
  }
  const shared = new Map();
  const present = path => {
    if (!shared.has(path)) shared.set(path, has(path));
    return shared.get(path);
  };
  for (const e of exercises) {
    if (!LEVELS.includes(e.level)) problems.push(`${e.id}: unknown level ${e.level}`);
    if (e.avoid_if?.some(part => !BODY_PARTS.includes(part))) problems.push(`${e.id}: unknown body part`);
    if (e.avoid_if && !['reviewed', 'needs trainer review'].includes(e.avoid_if_status))
      problems.push(`${e.id}: avoid_if is not marked`);
    if (!e.what || !(e.how?.length >= 2 && e.how.length <= 3)) problems.push(`${e.id}: no description`);
    if (!e.muscles.length) problems.push(`${e.id}: no muscles`);
    for (const sex of ['male', 'female']) {
      const clip = `clips/${e.id}-${sex}.bin`;
      if (!has(clip)) {
        problems.push(`missing animation: ${clip}`);
        continue;
      }
      const bytes = readFileSync(join(library, 'data', clip));
      if (bytes.toString('latin1', 0, 4) !== 'TTF1') {
        problems.push(`damaged animation: ${clip}`);
        continue;
      }
      const head = JSON.parse(bytes.toString('utf8', 8, bytes.readUInt32LE(4)));
      const equipment = [head.prop, head.stationary, ...(head.pieces ?? []).map(p => p[0]), ...(head.rigid ?? [])].filter(
        Boolean,
      );
      const parts = [`rigs/${head.rig}`, ...equipment.map(name => `equipment/${name}`)].flatMap(p => [`${p}.json`, `${p}.bin`]);
      for (const part of [...parts, `skins/${sex}.jpg`]) if (!present(part)) problems.push(`${e.id}: missing ${part}`);
    }
  }
  return problems;
}

if (process.argv[1]?.endsWith('check.mjs')) {
  const json = path => JSON.parse(readFileSync(path, 'utf8'));
  const exercises = json(files.out);
  const problems = findProblems({
    labels: Object.keys(json(files.labels).machine.criteria),
    names: json(files.names),
    rows: readRows(files.csv),
    exercises,
    library: libraryFolder(),
  });
  if (problems.length) {
    console.error(`${problems.length} problems:\n  ${problems.slice(0, 40).join('\n  ')}`);
    process.exit(1);
  }
  console.log(`OK: ${exercises.length} exercises, all labels known, all animation files present.`);
}
