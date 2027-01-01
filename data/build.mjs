/**
 * Builds data/exercises.json. Run again at any time: yarn data:build
 *
 *   --csv <file>   take a new machine list and keep a copy in data/source
 *   --refresh      download the MoveKit levels again
 */
import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { files, libraryFolder } from './paths.mjs';
import { readRows } from './csv.mjs';
import { BODY_PARTS, bodyParts, guessAvoid, guessLevel, LEVEL_FIXES, LEVELS, measure } from './rules.mjs';

const MOVEKIT = 'https://raw.githubusercontent.com/movekit-dev/exercise-database/HEAD/data/exercises.json';
const args = process.argv.slice(2);
const json = path => JSON.parse(readFileSync(path, 'utf8'));
const key = text => text.toLowerCase().replace(/[^a-z0-9]/g, '');

const at = args.indexOf('--csv');
if (at >= 0) {
  const from = resolve(args[at + 1]);
  if (from !== files.csv) copyFileSync(from, files.csv);
}

/** Only names and difficulty are kept. No MoveKit pictures or videos are used. */
async function levels() {
  if (args.includes('--refresh') || !existsSync(files.levels)) {
    const response = await fetch(MOVEKIT);
    if (!response.ok) throw new Error(`MoveKit answered ${response.status}`);
    const { exercises } = await response.json();
    const kept = exercises.map(e => ({ name: e.name, aliases: e.aliases ?? [], difficulty: e.difficulty }));
    writeFileSync(
      files.levels,
      `{"credit":"MoveKit exercise database, CC BY 4.0, https://github.com/movekit-dev/exercise-database",\n"exercises":[\n${kept
        .map(e => JSON.stringify(e))
        .join(',\n')}\n]}\n`,
    );
  }
  const map = new Map();
  const { exercises } = json(files.levels);
  for (const e of exercises) map.set(key(e.name), e.difficulty);
  for (const e of exercises) for (const alias of e.aliases) if (!map.has(key(alias))) map.set(key(alias), e.difficulty);
  return map;
}

const known = await levels();
const reviewed = json(files.reviewed);
const catalog = new Map(json(join(libraryFolder(), 'data', 'catalog.json')).map(e => [e.id, e]));
const machines = new Map();
const unsure = new Set();
for (const row of readRows(files.csv)) {
  if (!row.animation_id) continue;
  machines.set(row.animation_id, [...(machines.get(row.animation_id) ?? []), row.machine]);
  if (row.needs_check) unsure.add(row.animation_id);
}
// What a multi-gym has differs by brand, so its exercises are listed by station.
for (const id of new Set(json(files.stations).flatMap(station => station.exercises)))
  machines.set(id, [...(machines.get(id) ?? []), 'multi_gym']);
/** UrbanFitt's own exercises come with a level and notes. Notes are added to our own guess, so nothing gets less careful. */
const ownList = join(libraryFolder(), 'urbanfitt-exercises.json');
const own = new Map((existsSync(ownList) ? json(ownList) : []).map(e => [e.id, e]));
/** What every exercise trains and how to do it, written for this app. */
const descriptions = json(files.descriptions);
const bodyweight = new Set(json(files.bodyweight));

const missing = [];
const exercises = [];
for (const id of new Set([...machines.keys(), ...bodyweight])) {
  const entry = catalog.get(id);
  if (!entry) {
    missing.push(id);
    continue;
  }
  const review = reviewed[id] ?? {};
  const matched = known.get(key(entry.name));
  const mine = own.get(id);
  // UrbanFitt's own ones are all in one set of the library, so the set and the care come from the one they are based on.
  const base = catalog.get(mine?.based_on);
  const avoid = [...guessAvoid(entry), ...(base ? guessAvoid(base) : []), ...bodyParts(mine?.careful_with.value ?? [])];
  exercises.push({
    id,
    name: entry.name,
    machines: machines.get(id) ?? [],
    bodyweight: bodyweight.has(id),
    muscles: entry.muscles.map(({ name, share }) => ({ name, share })),
    mistakes: entry.mistakes.map(({ id: mistake, label, region }) => ({ id: mistake, label, region })),
    measure: measure({ ...entry, set: base?.set ?? entry.set }, bodyweight.has(id)),
    level: review.level ?? LEVEL_FIXES[id] ?? mine?.level.value ?? (LEVELS.includes(matched) ? matched : guessLevel(entry)),
    level_source: review.level
      ? 'trainer'
      : LEVEL_FIXES[id]
      ? 'fixed'
      : mine
      ? 'urbanfitt'
      : LEVELS.includes(matched)
      ? 'movekit'
      : 'guess',
    avoid_if: review.avoid_if ?? BODY_PARTS.filter(part => avoid.includes(part)),
    avoid_if_status: review.avoid_if ? 'reviewed' : 'needs trainer review',
    what: descriptions[id]?.what ?? '',
    how: descriptions[id]?.how ?? [],
    ...(unsure.has(id) ? { machine_match: 'needs check' } : {}),
  });
}
if (missing.length) {
  console.error(`Not in the TalkToFit catalog:\n  ${missing.join('\n  ')}`);
  process.exit(1);
}
writeFileSync(files.out, `[\n${exercises.map(e => JSON.stringify(e)).join(',\n')}\n]\n`);

const guessed = exercises.filter(e => e.level_source === 'guess');
console.log(
  `${exercises.length} exercises written, ${exercises.filter(e => !e.machines.length).length} of them bodyweight only.`,
);
console.log(`${guessed.length} levels are guesses: ${guessed.map(e => `${e.name} (${e.level})`).join(', ')}`);
