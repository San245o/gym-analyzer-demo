/**
 * Does what the app does with every photo in a folder, photos/ if none is given, through the running server, and compares
 * the answers with expected.json in that folder ({ "file.jpg": "machine_label" }, or a list when several answers are fine). Then it asks for one
 * workout with the machines found.
 *
 *   node data/try.mjs <access code> [folder] [server address]
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { root } from './paths.mjs';

const TYPES = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };
const [code, folder = join(root, 'photos'), server = 'http://localhost:4000'] = process.argv.slice(2);
const list = join(folder, 'expected.json');
const expected = existsSync(list) ? JSON.parse(readFileSync(list, 'utf8')) : {};
const files = readdirSync(folder).filter(file => TYPES[extname(file).toLowerCase()]);
const headers = { 'x-access-code': code };

async function look(file) {
  const body = new FormData();
  body.append('photo', new Blob([readFileSync(join(folder, file))], { type: TYPES[extname(file).toLowerCase()] }), file);
  const start = Date.now();
  const response = await fetch(`${server}/api/detect`, { method: 'POST', headers, body });
  return { file, answer: await response.json(), seconds: (Date.now() - start) / 1000 };
}

function judge({ file, answer }) {
  const right = expected[file] && [expected[file]].flat();
  if (answer.error) return `ERROR ${answer.error}`;
  if (!right) return '?';
  if (answer.status === 'sure') return right.includes(answer.machine) ? 'right' : 'WRONG and sure';
  const place = answer.guesses.findIndex(guess => right.includes(guess));
  return place < 0 ? 'missed' : `guess ${place + 1}`;
}

// The free tier of Gemini takes about 12 photos a minute, with the second looks, so more than a dozen are sent slowly.
const pause = files.length > 12 ? 5000 : 0;
const results = await Promise.all(
  files.map(async (file, i) => {
    await new Promise(resolve => setTimeout(resolve, pause ? i * pause : Math.floor(i / 4) * 1500));
    return look(file);
  }),
);
results.sort((a, b) => a.file.localeCompare(b.file));
for (const result of results) {
  const { answer, seconds, file } = result;
  const scores = Object.entries(answer.scores ?? {}).map(([label, share]) => `${label} ${share}`);
  const said =
    answer.status === 'sure'
      ? `sure: ${[answer.machine, ...(answer.also ?? [])].join(' + ')}`
      : `unsure: ${(answer.guesses ?? []).join(', ')}`;
  console.log(
    `${judge(result).padEnd(15)} ${file.padEnd(26)} ${said}  [${scores.join(', ')}]  (${seconds.toFixed(1)} s, should be ${[
      expected[file] ?? '?',
    ]
      .flat()
      .join(' or ')})`,
  );
}
const count = pattern => results.filter(r => pattern.test(judge(r))).length;
console.log(`\n${results.length} photos: ${count(/^right/)} right, ${count(/^guess/)} asked with the right one offered,`);
console.log(
  `${count(/^missed/)} missed, ${count(/^WRONG/)} wrong and sure, ${count(/^ERROR/)} errors, ${count(/^\?/)} not judged`,
);

const machines = [...new Set(results.flatMap(r => [expected[r.file] ?? r.answer.machine ?? []].flat().slice(0, 1)))];
if (machines.length) {
  const answers = { level: 'intermediate', goal: 'build_muscle', focus: [], minutes: 45, injuries: [] };
  const response = await fetch(`${server}/api/workout`, {
    method: 'POST',
    headers: { ...headers, 'content-type': 'application/json' },
    body: JSON.stringify({ machines, answers }),
  });
  const workout = await response.json();
  console.log(
    `\nWorkout for ${machines.join(', ')}: ${workout.status ?? workout.error}, ${workout.source}, ${workout.minutes} of 45 min`,
  );
  for (const e of workout.exercises ?? [])
    console.log(`  ${e.name} [${e.machine ?? 'bodyweight'}] ${e.sets} x ${e.amount} ${e.measure}`);
}
