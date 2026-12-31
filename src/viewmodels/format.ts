import type { WorkoutExercise } from '@core/api/schemas';
import { machineName } from '@core/machines';

type Dose = Pick<WorkoutExercise, 'measure' | 'sets' | 'amount' | 'restSeconds'>;

/** The three numbers of an exercise, with labels. */
export function doseParts({ measure, sets, amount, restSeconds }: Dose) {
  if (measure === 'minutes') return [{ label: 'Minutes', value: sets > 1 ? `${sets} x ${amount}` : String(amount) }];
  return [
    { label: 'Sets', value: String(sets) },
    measure === 'reps' ? { label: 'Reps', value: String(amount) } : { label: 'Hold', value: `${amount} s` },
    { label: 'Rest', value: `${restSeconds} s` },
  ];
}

export const placeName = (exercise: Pick<WorkoutExercise, 'machine'>) =>
  exercise.machine ? machineName(exercise.machine) : 'No machine needed';

export const addedText = (exercise: Pick<WorkoutExercise, 'added'>) =>
  exercise.added === 'bodyweight' ? 'Added: bodyweight' : exercise.added === 'other_machine' ? 'Added: also trains this' : null;
