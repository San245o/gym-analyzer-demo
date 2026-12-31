import type { Exercise } from '../exercises.js';
import type { Gemini } from '../gemini/gemini.js';
import { ENOUGH, findCandidates } from './candidates.js';
import { checkPlan } from './check-plan.js';
import { duration, simplePlan } from './simple-plan.js';
import type { Answers, Candidate, PlanCandidate, PlanItem, Workout } from './types.js';

export class WorkoutService {
  constructor(private readonly exercises: Exercise[]) {}

  /** The first exercise of the simple plan, so that its 3D files can be loaded early. */
  firstGuess(machines: string[], answers: Answers): string | null {
    if (answers.injuries.includes('heart')) return null;
    const candidates = findCandidates(this.exercises, machines, answers);
    return simplePlan(candidates.map(forGemini), answers)[0]?.id ?? null;
  }

  async create(machines: string[], answers: Answers, gemini: Gemini): Promise<Workout> {
    if (answers.injuries.includes('heart')) return { status: 'doctor' };
    const candidates = findCandidates(this.exercises, machines, answers);
    if (!candidates.length) return { status: 'nothing_safe' };

    const list = candidates.map(forGemini);
    const least = Math.min(ENOUGH, candidates.length);
    let source: 'gemini' | 'simple' = 'gemini';
    let plan: PlanItem[] = [];
    try {
      plan = checkPlan(await gemini.plan(list, answers), candidates, answers.minutes);
    } catch {
      // The simple plan below takes over.
    }
    if (plan.length < least) {
      plan = simplePlan(list, answers);
      source = 'simple';
    }
    if (!plan.length) return { status: 'nothing_safe' };
    return {
      status: 'ok',
      source,
      short: candidates.length < ENOUGH,
      minutes: Math.round(plan.reduce((sum, item) => sum + duration(item, find(candidates, item.id).exercise.measure), 0) / 60),
      exercises: plan.map(item => {
        const { exercise, machine, added } = find(candidates, item.id);
        const { name, measure, muscles, mistakes } = exercise;
        return { ...item, name, machine, added, measure, muscles, mistakes };
      }),
    };
  }
}

const find = (candidates: Candidate[], id: string) => candidates.find(c => c.exercise.id === id)!;

export const forGemini = ({ exercise, machine }: Candidate): PlanCandidate => ({
  id: exercise.id,
  name: exercise.name,
  machine: machine ?? 'bodyweight',
  muscles: exercise.muscles.map(m => m.name),
  level: exercise.level,
  measure: exercise.measure,
});
