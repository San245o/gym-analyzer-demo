import type { Exercise, Level } from '../exercises.js';
import { MOVES } from './note.js';
import { FOCUS, MUSCLES, type Answers, type Candidate } from './types.js';

export const ENOUGH = 3;
const LEVELS: Level[] = ['beginner', 'intermediate', 'advanced'];
const WEIGHTS = ['dumbbell', 'kettlebell', 'barbell', 'ez_bar'];

/** The confirmed machine an exercise can be done on. */
function machineFor(exercise: Exercise, confirmed: string[]) {
  const fits = exercise.machines.filter(machine => confirmed.includes(machine));
  // A dumbbell bench press needs dumbbells. A photo of only the bench does not show any.
  const needsWeight = exercise.machines.some(machine => WEIGHTS.includes(machine));
  if (fits.length === 1 && fits[0] === 'bench' && needsWeight) return null;
  return fits.find(machine => machine !== 'bench') ?? fits[0] ?? null;
}

const works = (exercise: Exercise, muscles: string[], least: number) =>
  exercise.muscles.some(m => m.share >= least && muscles.includes(m.name));

/** Bodyweight exercises for the whole body, or the parts that were asked for, to fill the time that the machines leave. */
export function fillers(all: Exercise[], found: Candidate[], answers: Answers): Candidate[] {
  const wanted = (answers.focus.length ? answers.focus : FOCUS).flatMap(part => MUSCLES[part]);
  return all
    .filter(e => e.bodyweight && !found.some(c => c.exercise.id === e.id) && isAllowed(e, answers) && works(e, wanted, 0.8))
    .map(exercise => ({ exercise, machine: null, added: 'bodyweight' }));
}

function isAllowed(exercise: Exercise, answers: Answers) {
  if (LEVELS.indexOf(exercise.level) > LEVELS.indexOf(answers.level)) return false;
  if (!answers.injuries.length) return true;
  // Nobody has looked at this one, so it is not shown to a person with an injury.
  if (!exercise.avoid_if) return false;
  return !exercise.avoid_if.some(part => (answers.injuries as string[]).includes(part));
}

const isAskedFor = ({ name }: Exercise, { wishes }: Answers) => Boolean(wishes?.moves.some(move => MOVES[move].test(name)));

/** Plain rules, no AI: what this person may do with these machines. */
export function findCandidates(all: Exercise[], confirmed: string[], answers: Answers): Candidate[] {
  const allowed = (exercise: Exercise) => isAllowed(exercise, answers);
  const onMachines = all.flatMap(exercise => {
    const machine = machineFor(exercise, confirmed);
    return machine ? [{ exercise, machine }] : [];
  });
  const wanted = answers.focus.length
    ? answers.focus.flatMap(part => MUSCLES[part])
    : onMachines.flatMap(({ exercise }) => exercise.muscles.filter(m => m.share >= 0.8).map(m => m.name));

  const found: Candidate[] = [];
  const add = (exercise: Exercise, machine: string | null, added: Candidate['added']) => {
    if (!found.some(c => c.exercise.id === exercise.id)) found.push({ exercise, machine, added });
  };
  for (const { exercise, machine } of onMachines) {
    // Losing fat needs cardio, whatever part of the body was asked for. So does a person who wants it.
    const cardio = exercise.measure === 'minutes' && (answers.goal === 'lose_fat' || answers.wishes?.cardio);
    const asked = answers.wishes?.machines.includes(machine) || isAskedFor(exercise, answers);
    if (allowed(exercise) && (cardio || asked || works(exercise, wanted, 0.8))) add(exercise, machine, null);
  }
  for (const exercise of all) {
    if (exercise.bodyweight && allowed(exercise) && isAskedFor(exercise, answers)) add(exercise, null, 'bodyweight');
  }
  if (found.length < ENOUGH) {
    for (const { exercise, machine } of onMachines) {
      if (allowed(exercise) && works(exercise, wanted, 0.3)) add(exercise, machine, 'other_machine');
    }
  }
  if (found.length < ENOUGH) {
    for (const exercise of all) {
      if (exercise.bodyweight && allowed(exercise) && works(exercise, wanted, 0.5)) add(exercise, null, 'bodyweight');
    }
  }
  return found;
}
