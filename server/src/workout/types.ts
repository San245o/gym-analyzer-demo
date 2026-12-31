import type { Exercise, Level, Measure } from '../exercises.js';

export const GOALS = ['build_muscle', 'get_stronger', 'lose_fat', 'general_fitness'] as const;
export const FOCUS = ['chest', 'back', 'shoulders', 'arms', 'core', 'legs', 'glutes'] as const;
/** The muscles that count for each part of the body. */
export const MUSCLES: Record<(typeof FOCUS)[number], string[]> = {
  chest: ['Chest'],
  back: ['Lats', 'Upper Back', 'Lower Back', 'Traps'],
  shoulders: ['Front Delts', 'Side Delts', 'Rear Delts'],
  arms: ['Biceps', 'Triceps', 'Forearms'],
  core: ['Core', 'Obliques'],
  legs: ['Quads', 'Hamstrings', 'Calves', 'Adductors', 'Abductors', 'Hip Flexors', 'Tibialis'],
  glutes: ['Glutes'],
};
export const INJURIES = ['knee', 'shoulder', 'lower_back', 'neck', 'wrist', 'ankle', 'hip', 'elbow', 'heart'] as const;
export const MINUTES = [20, 30, 45, 60] as const;

export interface Answers {
  level: Level;
  goal: (typeof GOALS)[number];
  /** Empty means full body. */
  focus: (typeof FOCUS)[number][];
  minutes: number;
  /** Empty means none. */
  injuries: (typeof INJURIES)[number][];
}

/** Why an exercise is in the list although it was not a first choice. */
export type Added = 'other_machine' | 'bodyweight';

export interface Candidate {
  exercise: Exercise;
  /** The confirmed machine it is done on, or null for bodyweight. */
  machine: string | null;
  added: Added | null;
}

/** What Gemini gets to see of an exercise. */
export interface PlanCandidate {
  id: string;
  name: string;
  machine: string;
  muscles: string[];
  level: Level;
  measure: Measure;
  /** Compound: at least two muscles work hard. */
  kind: 'compound' | 'isolation' | 'cardio';
}

export interface PlanItem {
  id: string;
  sets: number;
  amount: number;
  restSeconds: number;
  reason: string;
}

export interface WorkoutExercise extends Omit<PlanItem, 'amount'> {
  name: string;
  machine: string | null;
  added: Added | null;
  measure: Measure;
  amount: number;
  muscles: Exercise['muscles'];
  mistakes: Exercise['mistakes'];
}

export type Workout =
  | { status: 'doctor' }
  | { status: 'nothing_safe' }
  | {
      status: 'ok';
      /** Who made the plan. */
      source: 'gemini' | 'simple';
      /** Fewer than three safe exercises were found. */
      short: boolean;
      minutes: number;
      exercises: WorkoutExercise[];
    };
