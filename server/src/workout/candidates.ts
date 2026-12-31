import type { Exercise, Level } from '../exercises.js';
import type { Answers, Candidate } from './types.js';

export const ENOUGH = 3;
const LEVELS: Level[] = ['beginner', 'intermediate', 'advanced'];
const MUSCLES: Record<Answers['focus'][number], string[]> = {
  chest: ['Chest'],
  back: ['Lats', 'Upper Back', 'Lower Back', 'Traps'],
  shoulders: ['Front Delts', 'Side Delts', 'Rear Delts'],
  arms: ['Biceps', 'Triceps', 'Forearms'],
  core: ['Core', 'Obliques'],
  legs: ['Quads', 'Hamstrings', 'Calves', 'Adductors', 'Abductors', 'Hip Flexors', 'Tibialis'],
  glutes: ['Glutes'],
};
/** Our data has no or too few exercises for these two, but we know what they train. */
const NO_EXERCISES: Record<string, string[]> = {
  ab_roller: ['Core'],
  ghd_machine: ['Hamstrings', 'Glutes', 'Lower Back'],
};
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

/** Plain rules, no AI: what this person may do with these machines. */
export function findCandidates(all: Exercise[], confirmed: string[], answers: Answers): Candidate[] {
  const allowed = (exercise: Exercise) => {
    if (LEVELS.indexOf(exercise.level) > LEVELS.indexOf(answers.level)) return false;
    if (!answers.injuries.length) return true;
    // Nobody has looked at this one, so it is not shown to a person with an injury.
    if (!exercise.avoid_if) return false;
    return !exercise.avoid_if.some(part => (answers.injuries as string[]).includes(part));
  };
  const onMachines = all.flatMap(exercise => {
    const machine = machineFor(exercise, confirmed);
    return machine ? [{ exercise, machine }] : [];
  });
  const wanted = answers.focus.length
    ? answers.focus.flatMap(part => MUSCLES[part])
    : [
        ...confirmed.flatMap(machine => NO_EXERCISES[machine] ?? []),
        ...onMachines.flatMap(({ exercise }) => exercise.muscles.filter(m => m.share >= 0.8).map(m => m.name)),
      ];

  const found: Candidate[] = [];
  const add = (exercise: Exercise, machine: string | null, added: Candidate['added']) => {
    if (!found.some(c => c.exercise.id === exercise.id)) found.push({ exercise, machine, added });
  };
  for (const { exercise, machine } of onMachines) {
    if (allowed(exercise) && works(exercise, wanted, 0.8)) add(exercise, machine, null);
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
