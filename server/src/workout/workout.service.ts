import type { Exercise, Station } from '../exercises.js';
import type { Gemini } from '../gemini/gemini.js';
import { ENOUGH, fillers, findCandidates } from './candidates.js';
import { checkPlan } from './check-plan.js';
import { BODYWEIGHT, duration, simplePlan } from './simple-plan.js';
import type { Answers, Candidate, PlanCandidate, PlanItem, Workout } from './types.js';

export const MULTI_GYM = 'multi_gym';
/** The share of the time that a workout has to use. */
const FULL_FROM = 0.75;
/** A muscle with this share works hard. Two of them make a compound exercise. */
const HARD = 0.6;
const ONE_JOINT = ['Biceps', 'Triceps', 'Forearms', 'Core', 'Obliques', 'Abductors', 'Adductors', 'Calves'];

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

  /** What to choose from. Bodyweight exercises join in when these machines alone cannot fill the time. */
  private candidates(machines: string[], answers: Answers, stations?: string[]) {
    const exercises = this.fitting(stations);
    const found = findCandidates(exercises, machines, answers);
    const list = found.map(forGemini);
    const full = seconds(simplePlan(list, answers), list) >= answers.minutes * 60 * FULL_FROM;
    return found.length && !full ? [...found, ...fillers(exercises, found, answers)] : found;
  }

  /** The first exercise of the simple plan, so that its 3D files can be loaded early. */
  firstGuess(machines: string[], answers: Answers, stations?: string[]): string | null {
    if (answers.injuries.includes('heart')) return null;
    const candidates = this.candidates(machines, answers, stations);
    return simplePlan(candidates.map(forGemini), answers)[0]?.id ?? null;
  }

  async create(machines: string[], answers: Answers, gemini: Gemini, stations?: string[]): Promise<Workout> {
    if (answers.injuries.includes('heart')) return { status: 'doctor' };
    const candidates = this.candidates(machines, answers, stations);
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
    // Gemini often leaves out a part of the body, the cardio or half of the time. Our rules decide, its picks are wishes.
    if (plan.length < least) {
      plan = [];
      source = 'simple';
    }
    plan = simplePlan(list, answers, plan);
    if (!plan.length) return { status: 'nothing_safe' };
    return {
      status: 'ok',
      source,
      short: plan.length < ENOUGH,
      minutes: Math.round(seconds(plan, list) / 60),
      exercises: plan.map(item => {
        const { exercise, machine, added } = find(candidates, item.id);
        const { name, measure, muscles, mistakes } = exercise;
        return { ...item, name, machine, added, measure, muscles, mistakes };
      }),
    };
  }
}

const seconds = (plan: PlanItem[], list: PlanCandidate[]) =>
  plan.reduce((sum, item) => sum + duration(item, list.find(c => c.id === item.id)!.measure), 0);

const find = (candidates: Candidate[], id: string) => candidates.find(c => c.exercise.id === id)!;

export const forGemini = ({ exercise, machine }: Candidate): PlanCandidate => ({
  id: exercise.id,
  name: exercise.name,
  machine: machine ?? BODYWEIGHT,
  muscles: exercise.muscles.map(m => m.name),
  level: exercise.level,
  measure: exercise.measure,
  kind:
    exercise.measure === 'minutes'
      ? 'cardio'
      : exercise.muscles.filter(m => m.share >= HARD).length > 1 && !ONE_JOINT.includes(exercise.muscles[0]!.name)
      ? 'compound'
      : 'isolation',
});
