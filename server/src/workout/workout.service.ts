import type { Exercise, Station } from '../exercises.js';
import type { Gemini } from '../gemini/gemini.js';
import { ENOUGH, findCandidates } from './candidates.js';
import { checkPlan } from './check-plan.js';
import { duration, simplePlan } from './simple-plan.js';
import type { Answers, Candidate, PlanCandidate, PlanItem, Workout } from './types.js';

export const MULTI_GYM = 'multi_gym';

export class WorkoutService {
  constructor(private readonly exercises: Exercise[], private readonly stations: Station[] = []) {}

  /** Leaves out what this multi-gym does not have. Without a list, only the usual stations count. */
  private fitting(ticked?: string[]) {
    if (!this.stations.length) return this.exercises;
    const here = this.stations.filter(station => (ticked ? ticked.includes(station.id) : station.usual));
    const possible = new Set(here.flatMap(station => station.exercises));
    return this.exercises.map(e =>
      e.machines.includes(MULTI_GYM) && !possible.has(e.id) ? { ...e, machines: e.machines.filter(m => m !== MULTI_GYM) } : e,
    );
  }

  /** The first exercise of the simple plan, so that its 3D files can be loaded early. */
  firstGuess(machines: string[], answers: Answers, stations?: string[]): string | null {
    if (answers.injuries.includes('heart')) return null;
    const candidates = findCandidates(this.fitting(stations), machines, answers);
    return simplePlan(candidates.map(forGemini), answers)[0]?.id ?? null;
  }

  async create(machines: string[], answers: Answers, gemini: Gemini, stations?: string[]): Promise<Workout> {
    if (answers.injuries.includes('heart')) return { status: 'doctor' };
    const candidates = findCandidates(this.fitting(stations), machines, answers);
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
    } else {
      plan = fillUp(plan, list, answers);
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

/** Gemini often stops early. Uses the time that is left, and keeps cardio at the end if it was there. */
function fillUp(plan: PlanItem[], list: PlanCandidate[], answers: Answers): PlanItem[] {
  const cardio = (item?: PlanItem) => list.find(c => c.id === item?.id)?.measure === 'minutes';
  const end = cardio(plan.at(-1)) ? plan.length - 1 : plan.length;
  return [...plan.slice(0, end), ...simplePlan(list, answers, plan), ...plan.slice(end)];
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
