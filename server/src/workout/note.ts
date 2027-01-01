import { z } from 'zod';
import type { Exercise } from '../exercises.js';
import { FOCUS, INJURIES, MUSCLES, type Answers, type Focus, type Injury } from './types.js';

/** Movements that a person can ask for or leave out. The name of the exercise decides. */
export const MOVES = {
  squats: /squat|thruster|wall sit/i,
  lunges: /lunge|split squat|step.?ups?\b/i,
  deadlifts: /deadlift|rack.pull|good.?morning/i,
  bench_press: /(bench|chest|floor|incline|decline).*press/i,
  overhead_press: /overhead press|shoulder press|military|push press|arnold|z.press|bradford|jerk|thruster/i,
  pull_ups: /(pull|chin)[- ]?ups?\b/i,
  push_ups: /push[- ]?ups?\b/i,
  dips: /\bdips?\b(?! bar)/i,
  rows: /^(?!.*upright).*\brows?\b/i,
  pulldowns: /pull-?downs?\b/i,
  biceps_curls: /^(?!.*(leg|hamstring|nordic|wrist|jefferson)).*curl/i,
  crunches: /crunch|sit-?\s?ups?\b/i,
  planks: /plank/i,
  jumps: /jump|burpee|skater|sprinter start/i,
  running: /\brun|jog/i,
  swings_and_throws: /swing|snatch(?!-grip)|clean|slam|throw/i,
} as const;
export type Move = keyof typeof MOVES;
const MOVE_NAMES = Object.keys(MOVES) as [Move, ...Move[]];
export const NOTE_LENGTH = 300;

const listOf = <T extends string>(values: readonly [T, ...T[]]) =>
  // One strange word must not spoil the rest.
  z
    .array(z.unknown())
    .catch([])
    .transform(list => [...new Set(list.filter((one): one is T => (values as readonly unknown[]).includes(one)))]);

/** What Gemini made of the note. Only fixed words, so nothing it says can add an exercise or reach the screen. */
const shape = (machines: string[]) =>
  z.object({
    see_doctor: z.boolean().catch(false),
    pain: listOf(INJURIES),
    train_more: listOf(FOCUS),
    leave_out: listOf(FOCUS),
    moves_wanted: listOf(MOVE_NAMES),
    moves_not_wanted: listOf(MOVE_NAMES),
    machines_wanted: z
      .array(z.string())
      .catch([])
      .transform(list => list.filter(one => machines.includes(one))),
    machines_not_wanted: z
      .array(z.string())
      .catch([])
      .transform(list => list.filter(one => machines.includes(one))),
    cardio: z.enum(['not_mentioned', 'wanted', 'not_wanted']).catch('not_mentioned'),
    easier: z.boolean().catch(false),
  });
export type Note = z.output<ReturnType<typeof shape>>;

/** The answer format for Gemini, as JSON schema. */
export const noteFormat = (machines: string[]) => {
  const list = (values: readonly string[]) => ({ type: 'array', items: { type: 'string', enum: values } });
  const properties = {
    see_doctor: { type: 'boolean' },
    pain: list(INJURIES),
    train_more: list(FOCUS),
    leave_out: list(FOCUS),
    moves_wanted: list(MOVE_NAMES),
    moves_not_wanted: list(MOVE_NAMES),
    machines_wanted: list(machines),
    machines_not_wanted: list(machines),
    cardio: { type: 'string', enum: ['not_mentioned', 'wanted', 'not_wanted'] },
    easier: { type: 'boolean' },
  };
  return { type: 'object', properties, required: Object.keys(properties) };
};

/** Null when the answer is not even an object. */
export function checkNote(answer: unknown, machines: string[]): Note | null {
  const parsed = shape(machines).safeParse(answer);
  return parsed.success ? parsed.data : null;
}

const DOCTOR =
  /\b(heart|cardiac|blood pressure|bp|stroke|pregnan\w*|chest pain|surgery|operation|hernia|epilep\w*|seizures?|dizz\w*|faint\w*)\b/i;
const HURTS = /pain|hurt|ache|aching|injur|sore|sprain|strain|problem|issue|torn|weak|bad\b|dard/i;
const PLACES: [RegExp, Injury][] = [
  [/knee/i, 'knee'],
  [/shoulder/i, 'shoulder'],
  [/\bback\b|spine|disc|sciatica/i, 'lower_back'],
  [/neck/i, 'neck'],
  [/wrist/i, 'wrist'],
  [/ankle/i, 'ankle'],
  [/\bhips?\b/i, 'hip'],
  [/elbow/i, 'elbow'],
];

/** When Gemini cannot read the note: words that may mean pain still count. Rather too careful than not enough. */
export function worriesIn(text: string): Note {
  return {
    ...checkNote({}, [])!,
    see_doctor: DOCTOR.test(text),
    pain: HURTS.test(text) ? PLACES.filter(([word]) => word.test(text)).map(([, part]) => part) : [],
  };
}

/** "No legs today" means no deadlifts and hip thrusts either, unless the person wants the glutes. */
const leftOut = ({ leave_out, train_more }: Note): Focus[] =>
  leave_out.includes('legs') && !train_more.includes('glutes') ? [...new Set<Focus>([...leave_out, 'glutes'])] : leave_out;

/** The answers as they are with the note. */
export function withNote(answers: Answers, note: Note): Answers {
  const leaveOut = leftOut(note);
  const more = note.train_more.filter(part => !leaveOut.includes(part));
  const focus = answers.focus.filter(part => !leaveOut.includes(part));
  return {
    ...answers,
    level: note.easier && answers.level === 'advanced' ? 'intermediate' : note.easier ? 'beginner' : answers.level,
    focus: focus.length ? [...new Set([...focus, ...more])] : [],
    injuries: [...new Set([...answers.injuries, ...note.pain, ...(note.see_doctor ? (['heart'] as const) : [])])],
    wishes: {
      more,
      moves: note.moves_wanted.filter(move => !note.moves_not_wanted.includes(move)),
      machines: note.machines_wanted.filter(machine => !note.machines_not_wanted.includes(machine)),
      cardio: note.cardio === 'wanted',
    },
  };
}

/** What the person does not want today. */
export function isUnwanted(exercise: Exercise, note: Note) {
  const cardio = exercise.measure === 'minutes';
  return (
    (note.cardio === 'not_wanted' && cardio) ||
    note.moves_not_wanted.some(move => MOVES[move].test(exercise.name)) ||
    (!cardio && leftOut(note).some(part => MUSCLES[part].includes(exercise.muscles[0]!.name)))
  );
}

const words = (value: string) => value.replace(/_/g, ' ');
const sentence = (value: string) => value[0]!.toUpperCase() + value.slice(1);

/** Short lines for the app about what the note changed. Only what is really true for this workout. */
export function usedFrom(
  note: Note,
  before: Answers,
  plan: { name: string; machine: string | null; measure: Exercise['measure']; muscles: Exercise['muscles'] }[],
  names: Record<string, string>,
): string[] {
  const more = (part: Focus) => plan.some(e => MUSCLES[part].includes(e.muscles[0]!.name));
  const pain = note.pain.filter(part => !before.injuries.includes(part));
  return [
    ...pain.map(part => `careful with your ${words(part)}`),
    ...note.leave_out.map(part => `no exercises for your ${part}`),
    ...note.moves_not_wanted.map(move => `no ${words(move)}`),
    ...note.machines_not_wanted.map(machine => `without: ${names[machine] ?? words(machine)}`),
    ...(note.cardio === 'not_wanted' ? ['no cardio'] : []),
    ...(note.easier && before.level !== 'beginner' ? ['easier exercises'] : []),
    ...note.train_more
      .filter(part => !note.leave_out.includes(part))
      .map(part => (more(part) ? `more for your ${part}` : `nothing for your ${part} fits your machines and answers`)),
    ...note.moves_wanted
      .filter(move => !note.moves_not_wanted.includes(move))
      .map(move =>
        plan.some(e => MOVES[move].test(e.name)) ? `with ${words(move)}` : `${words(move)} do not fit your machines and answers`,
      ),
    ...note.machines_wanted
      .filter(machine => !note.machines_not_wanted.includes(machine))
      .map(machine => {
        const name = names[machine] ?? words(machine);
        return plan.some(e => e.machine === machine) ? `uses: ${name}` : `does not fit your answers: ${name}`;
      }),
    ...(note.cardio === 'wanted'
      ? [plan.some(e => e.measure === 'minutes') ? 'with cardio' : 'no cardio machine in your list']
      : []),
  ].map(sentence);
}
