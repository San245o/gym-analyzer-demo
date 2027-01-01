import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { root } from './paths.js';

export type Level = 'beginner' | 'intermediate' | 'advanced';
export type Measure = 'reps' | 'seconds' | 'minutes';

export interface Exercise {
  id: string;
  name: string;
  machines: string[];
  bodyweight: boolean;
  muscles: { name: string; share: number }[];
  mistakes: { id: string; label: string; region: string }[];
  measure: Measure;
  level: Level;
  /** Body parts it may hurt. Missing means nobody has looked at it yet. */
  avoid_if?: string[] | null;
  /** One sentence on what it trains. */
  what: string;
  /** How to do it, in two or three steps. */
  how: string[];
}

export const readExercises = () => JSON.parse(readFileSync(join(root, 'data', 'exercises.json'), 'utf8')) as Exercise[];

/** One place to train on a multi-gym. Every brand puts others together. */
export interface Station {
  id: string;
  name: string;
  /** Nearly every multi-gym has it, so it counts when nobody has looked. */
  usual?: boolean;
  /** What a photo shows when the station is there. */
  seen: string;
  exercises: string[];
}

export const readStations = () => JSON.parse(readFileSync(join(root, 'data', 'source', 'multi-gym.json'), 'utf8')) as Station[];

/** A machine that is often in the same photo, or part of the same frame, as another one. */
export interface Also {
  /** Only counts when the photo shows one of these. */
  with: string[];
  add: string;
  /** What a photo shows when it is there. */
  seen: string;
}

export const readAlso = () => JSON.parse(readFileSync(join(root, 'data', 'source', 'also.json'), 'utf8')) as Also[];

export interface Questions {
  machine: { type: string; instructions: string; criteria: Record<string, string> };
}

/** The exact question for the Decisions API, the labels it can answer with, and their names in the app. */
export const readQuestions = () => {
  const questions = JSON.parse(readFileSync(join(root, 'data', 'source', 'gym-prompt-v4.json'), 'utf8')) as Questions;
  const labels = Object.keys(questions.machine.criteria).filter(label => label !== 'other');
  const names = JSON.parse(readFileSync(join(root, 'data', 'source', 'machine-names.json'), 'utf8')) as Record<string, string>;
  return { questions, labels, names };
};
