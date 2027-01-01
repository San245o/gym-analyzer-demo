import type { Exercise, Station } from '../exercises.js';
import type { Gemini } from '../gemini/gemini.js';
import { ENOUGH, fillers, findCandidates } from './candidates.js';
import { checkNote, isUnwanted, usedFrom, withNote, worriesIn, type Note } from './note.js';
import { BODYWEIGHT, duration, simplePlan } from './simple-plan.js';
import type { Answers, Candidate, PlanCandidate, PlanItem, Workout } from './types.js';

export const MULTI_GYM = 'multi_gym';
/** The share of the time that a workout has to use. */
const FULL_FROM = 0.75;
/** A muscle with this share works hard. Two of them make a compound exercise. */
const HARD = 0.6;
const ONE_JOINT = ['Biceps', 'Triceps', 'Forearms', 'Core', 'Obliques', 'Abductors', 'Adductors', 'Calves'];

export class WorkoutService {
  constructor(
    private readonly exercises: Exercise[],
    private readonly stations: Station[] = [],
    /** Names of the machines, to say what the note changed. */
    private readonly names: Record<string, string> = {},
  ) {}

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
  private candidates(machines: string[], answers: Answers, stations?: string[], note?: Note | null) {
    const all = this.fitting(stations);
    const exercises = note ? all.filter(e => !isUnwanted(e, note)) : all;
    const found = findCandidates(exercises, machines, answers);
    const list = found.map(forPlan);
    const full = seconds(simplePlan(list, answers), list) >= answers.minutes * 60 * FULL_FROM;
    return found.length && !full ? [...found, ...fillers(exercises, found, answers)] : found;
  }

  /** The first exercise, so that its 3D files can be loaded while Gemini reads the note. */
  firstGuess(machines: string[], answers: Answers, stations?: string[]): string | null {
    if (answers.injuries.includes('heart')) return null;
    const candidates = this.candidates(machines, answers, stations);
    return simplePlan(candidates.map(forPlan), answers)[0]?.id ?? null;
  }

  /** Our own rules make the workout. Gemini only reads the note, if there is one. */
  async create(
    machines: string[],
    given: Answers,
    text = '',
    gemini: Gemini | null = null,
    stations?: string[],
  ): Promise<Workout> {
    if (given.injuries.includes('heart')) return { status: 'doctor' };
    const read = text ? await this.read(text, machines, gemini) : null;
    const note = read ?? (text ? worriesIn(text) : null);
    const answers = note ? withNote(given, note) : given;
    if (answers.injuries.includes('heart')) return { status: 'doctor' };

    const left = machines.filter(machine => !note?.machines_not_wanted.includes(machine));
    const candidates = this.candidates(left, answers, stations, note);
    const list = candidates.map(forPlan);
    const plan = simplePlan(list, answers);
    if (!plan.length) return { status: 'nothing_safe' };
    const exercises = plan.map(item => {
      const { exercise, machine, added } = candidates.find(c => c.exercise.id === item.id)!;
      const { name, measure, muscles, mistakes, what, how } = exercise;
      return { ...item, name, machine, added, measure, muscles, mistakes, reason: what, how };
    });
    return {
      status: 'ok',
      source: 'gemini',
      short: plan.length < ENOUGH,
      minutes: Math.round(seconds(plan, list) / 60),
      exercises,
      ...(note && { note: { read: Boolean(read), used: usedFrom(note, given, exercises, this.names) } }),
    };
  }

  private async read(text: string, machines: string[], gemini: Gemini | null) {
    try {
      const known = Object.fromEntries(machines.map(machine => [machine, this.names[machine] ?? machine]));
      return gemini && checkNote(await gemini.readNote(text, known), machines);
    } catch {
      // The app says that nobody could read it. The reason is in the log, without the note.
      return null;
    }
  }
}

const seconds = (plan: PlanItem[], list: PlanCandidate[]) =>
  plan.reduce((sum, item) => sum + duration(item, list.find(c => c.id === item.id)!.measure), 0);

export const forPlan = ({ exercise, machine }: Candidate): PlanCandidate => ({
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
