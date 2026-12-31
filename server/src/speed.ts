import sharp from 'sharp';
import { readExercises, readQuestions } from './exercises.js';
import { RealGemini } from './gemini/real-gemini.js';
import { findCandidates } from './workout/candidates.js';
import { checkPlan } from './workout/check-plan.js';
import { forGemini } from './workout/workout.service.js';
import type { Answers } from './workout/types.js';

/**
 * Compares how long the models need, with your key: `yarn --cwd server speed`.
 * Sends a grey test picture and made-up answers. It prints times only.
 */
const key = process.env.GEMINI_API_KEY?.trim();
if (!key) {
  console.log('No GEMINI_API_KEY in this terminal.');
  process.exit(1);
}
const limit = 50_000;
const limits = { decide: limit, stations: limit, lookAgain: limit, plan: limit };
const { questions, labels } = readQuestions();
const answers: Answers = { level: 'beginner', goal: 'build_muscle', focus: [], minutes: 30, injuries: [] };
const candidates = findCandidates(readExercises(), ['treadmill', 'elliptical', 'dumbbell', 'torso_rotation_machine'], answers);
const picture = await sharp({ create: { width: 1024, height: 768, channels: 3, background: '#888888' } })
  .jpeg()
  .toBuffer();

async function time(name: string, job: () => Promise<string>) {
  const start = Date.now();
  const result = await job().catch((error: Error) => error.message);
  console.log(`  ${name.padEnd(48)} ${((Date.now() - start) / 1000).toFixed(1).padStart(5)} s   ${result}`);
}

console.log(`\n  Asking all models at once, at most ${limit / 1000} seconds\n`);
await Promise.all([
  time('gemini-decision-2: photo', async () => {
    await new RealGemini({ key, questions, labels, limits }).decide(picture);
    return 'ok';
  }),
  ...(
    [
      ['gemini-helium', 'minimal'],
      ['gemini-helium', 'low'],
      ['gemini-3.5-flash-lite', 'minimal'],
    ] as const
  ).flatMap(([model, thinking]) => {
    const gemini = new RealGemini({ key, questions, labels, limits, model, thinking });
    return [
      time(`${model}, ${thinking}: second look`, async () => {
        await gemini.lookAgain(picture);
        return 'ok';
      }),
      time(`${model}, ${thinking}: workout`, async () => {
        const plan = checkPlan(await gemini.plan(candidates.map(forGemini), answers), candidates, answers.minutes);
        return `${plan.length} usable exercises`;
      }),
    ];
  }),
]);
