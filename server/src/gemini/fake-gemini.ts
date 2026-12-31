import { createHash } from 'node:crypto';
import { setTimeout as wait } from 'node:timers/promises';
import type { Station } from '../exercises.js';
import { simplePlan } from '../workout/simple-plan.js';
import type { Answers, PlanCandidate } from '../workout/types.js';
import type { Decision, Gemini, SecondLook } from './gemini.js';

/** Made-up results for demo mode. The same photo always gives the same result. */
const SURE = [
  'lat_pulldown_machine',
  'leg_press_machine',
  'chest_press_machine',
  'dumbbell',
  'seated_row_machine',
  'functional_trainer',
  'smith_machine',
  'leg_extension_machine',
  'shoulder_press_machine',
  'treadmill',
];
const UNSURE = ['back_row_machine', 'seated_row_machine', 'pulley_machine'];

export class FakeGemini implements Gemini {
  constructor(private readonly delay = 900) {}

  async decide(jpeg: Buffer): Promise<Decision> {
    const n = createHash('sha256').update(jpeg).digest().readUInt32BE(0);
    await wait(this.delay * (0.6 + (n % 10) / 10));
    // About one photo in four is unsure, to show that screen too.
    if (n % 4 === 0) return { choice: UNSURE[0]!, probabilities: { [UNSURE[0]!]: 0.46, [UNSURE[1]!]: 0.31, [UNSURE[2]!]: 0.12 } };
    const machine = SURE[(n >>> 4) % SURE.length]!;
    return { choice: machine, probabilities: { [machine]: 0.95 } };
  }

  async stations(_: Buffer, stations: Station[]) {
    await wait(this.delay);
    return Object.fromEntries(stations.map(({ id, usual }) => [id, usual ? 0.95 : 0.05]));
  }

  async lookAgain(): Promise<SecondLook> {
    await wait(this.delay);
    return { machine: 'not_sure', guesses: UNSURE };
  }

  async plan(candidates: PlanCandidate[], answers: Answers): Promise<unknown> {
    await wait(this.delay * 1.5);
    return {
      exercises: simplePlan(candidates, answers).map(item => ({
        id: item.id,
        sets: item.sets,
        amount: item.amount,
        rest_seconds: item.restSeconds,
        reason: item.reason,
      })),
    };
  }
}
