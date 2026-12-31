import type { WorkoutExercise } from '@core/api/schemas';

export type Routes = {
  Start: undefined;
  Photos: undefined;
  Machines: undefined;
  Questions: undefined;
  Workout: undefined;
  Exercise: { exercise: WorkoutExercise };
  Settings: undefined;
  Credits: undefined;
};

declare global {
  namespace ReactNavigation {
    interface RootParamList extends Routes {}
  }
}
