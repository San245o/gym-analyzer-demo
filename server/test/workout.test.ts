import { describe, expect, it } from 'vitest';
import { readExercises, readQuestions, readStations, type Exercise } from '../src/exercises.js';
import { FakeGemini } from '../src/gemini/fake-gemini.js';
import type { Gemini } from '../src/gemini/gemini.js';
import { findCandidates } from '../src/workout/candidates.js';
import { GOALS, INJURIES, MINUTES, type Answers, type PlanCandidate, type Workout } from '../src/workout/types.js';
import { WorkoutService } from '../src/workout/workout.service.js';

const all = readExercises();
const { labels } = readQuestions();
const answers = (more: Partial<Answers> = {}): Answers => ({
  level: 'advanced',
  goal: 'build_muscle',
  focus: [],
  minutes: 45,
  injuries: [],
  ...more,
});
const planning = (plan: (list: PlanCandidate[]) => unknown) => {
  const seen: { list?: PlanCandidate[]; answers?: Answers } = {};
  const gemini = {
    plan: async (list: PlanCandidate[], given: Answers) => {
      Object.assign(seen, { list, answers: given });
      return plan(list);
    },
  } as unknown as Gemini;
  return { gemini, seen };
};
const line = (id: string, more: object = {}) => ({ id, sets: 3, amount: 10, rest_seconds: 60, reason: 'Good for you.', ...more });
const ok = (workout: Workout) => {
  if (workout.status !== 'ok') throw new Error(workout.status);
  return workout;
};
const service = new WorkoutService(all, readStations());
const exercise = (id: string, more: Partial<Exercise> = {}): Exercise => ({
  id,
  name: id,
  machines: ['bench'],
  bodyweight: false,
  muscles: [{ name: 'Chest', share: 1 }],
  mistakes: [],
  measure: 'reps',
  level: 'beginner',
  avoid_if: [],
  ...more,
});

describe('multi-gym', () => {
  const offered = async (stations?: string[]) => {
    const { gemini, seen } = planning(() => ({}));
    await service.create(['multi_gym'], answers(), gemini, stations);
    return seen.list!.filter(c => c.machine === 'multi_gym').map(c => c.id);
  };
  const of = (...ids: string[]) =>
    readStations()
      .filter(({ id }) => ids.includes(id))
      .flatMap(({ exercises }) => exercises)
      .sort();

  it('offers only what the ticked stations can do', async () => {
    expect((await offered(['leg_curl', 'lat_pulldown'])).sort()).toEqual(of('leg_curl', 'lat_pulldown'));
  });
  it('counts on the usual stations when an older app sends none', async () => {
    expect((await offered()).sort()).toEqual(of('chest_press', 'lat_pulldown', 'leg_extension'));
  });
  it('has 3D exercises for every station', () => {
    const known = new Set(all.map(e => e.id));
    for (const { id, exercises } of readStations())
      expect([id, exercises.length > 0 && exercises.every(e => known.has(e))]).toEqual([id, true]);
  });
});

describe('safety rules', () => {
  it('makes no workout for heart or blood pressure, and does not ask Gemini', async () => {
    const { gemini, seen } = planning(() => ({}));
    expect(await service.create(['dumbbell'], answers({ injuries: ['heart'] }), gemini)).toEqual({ status: 'doctor' });
    expect(seen.list).toBeUndefined();
    expect(service.firstGuess(['dumbbell'], answers({ injuries: ['heart'] }))).toBeNull();
  });

  it('removes exercises for an injury', () => {
    const list = findCandidates(all, ['dumbbell', 'leg_press_machine'], answers({ injuries: ['knee', 'elbow'] }));
    expect(list.length).toBeGreaterThan(3);
    for (const { exercise: e } of list) expect(e.avoid_if).not.toEqual(expect.arrayContaining(['knee']));
    expect(list.some(c => c.exercise.avoid_if!.includes('elbow'))).toBe(false);
  });

  it('hides an exercise nobody has looked at, but only from people with an injury', () => {
    const data = [exercise('new', { avoid_if: null }), exercise('older', { avoid_if: undefined }), exercise('known')];
    expect(findCandidates(data, ['bench'], answers({ injuries: ['wrist'] })).map(c => c.exercise.id)).toEqual(['known']);
    expect(findCandidates(data, ['bench'], answers())).toHaveLength(3);
  });

  it('removes exercises above the level', () => {
    const list = findCandidates(all, ['barbell', 'dumbbell'], answers({ level: 'beginner' }));
    expect(new Set(list.map(c => c.exercise.level))).toEqual(new Set(['beginner']));
  });

  it('says so when nothing is safe', async () => {
    const data = [exercise('a', { avoid_if: ['wrist'] }), exercise('b', { bodyweight: true, machines: [], avoid_if: ['wrist'] })];
    const { gemini } = planning(() => ({}));
    expect(await new WorkoutService(data).create(['bench'], answers({ injuries: ['wrist'] }), gemini)).toEqual({
      status: 'nothing_safe',
    });
  });
});

describe('when there are few exercises', () => {
  it('adds bodyweight ones for the same muscles, with a label', () => {
    const list = findCandidates(all, ['leg_extension_machine'], answers({ level: 'beginner' }));
    const added = list.filter(c => c.added);
    expect(list.length).toBeGreaterThanOrEqual(3);
    expect(added.length).toBeGreaterThan(0);
    for (const c of added) {
      expect(c).toMatchObject({ added: 'bodyweight', machine: null });
      expect(c.exercise.muscles.map(m => m.name)).toContain('Quads');
    }
  });

  it('takes the other confirmed machines first', () => {
    const data = [
      exercise('press'),
      exercise('dips', {
        machines: ['dumbbell'],
        muscles: [
          { name: 'Triceps', share: 1 },
          { name: 'Chest', share: 0.5 },
        ],
      }),
      exercise('push', { machines: [], bodyweight: true }),
    ];
    expect(findCandidates(data, ['bench', 'dumbbell'], answers({ focus: ['chest'] })).map(c => c.added)).toEqual([
      null,
      'other_machine',
      'bodyweight',
    ]);
  });

  it('does not take weights for granted when only a bench was seen', () => {
    const ids = findCandidates(all, ['bench'], answers())
      .filter(c => !c.added)
      .map(c => c.exercise.id);
    expect(ids).toContain('bench-dips');
    expect(ids).not.toContain('dumbbell-bench-press');
    expect(findCandidates(all, ['bench', 'dumbbell'], answers()).map(c => c.exercise.id)).toContain('dumbbell-bench-press');
  });

  it('has exercises for the new machines, and none that need something nobody saw', () => {
    const on = (...seen: string[]) =>
      findCandidates(all, seen, answers({ level: 'advanced' })).flatMap(c => (c.added ? [] : [c.exercise.id]));
    expect(on('suspension_trainer').length).toBeGreaterThan(20);
    expect(on('resistance_band').length).toBeGreaterThan(15);
    expect(on('pull_up_bar')).toEqual(expect.arrayContaining(['pull-ups', 'hanging-leg-raise', 'dead-hang']));
    expect(on('ez_bar')).not.toContain('ez-bar-preacher-curl');
    expect(on('resistance_band')).not.toContain('band-assisted-pull-up');
  });

  it('adds bodyweight exercises where the level leaves too little', () => {
    const on = (machine: string, level: 'beginner' | 'advanced') =>
      findCandidates(all, [machine], answers({ level })).map(c => c.added ?? c.exercise.id);
    expect(on('ghd_machine', 'advanced')).toEqual(['glute-ham-raise', 'ghd-back-extension', 'ghd-sit-up']);
    expect(new Set(on('ghd_machine', 'beginner'))).toEqual(new Set(['bodyweight']));
    expect(on('ab_roller', 'beginner').slice(0, 2)).toEqual(['short-ab-wheel-rollout-to-a-wall', 'bodyweight']);
  });
});

describe('the answer of Gemini is checked', () => {
  const ids = ['lat-pulldown', 'wide-grip-lat-pulldown', 'narrow-pulldown', 'machine-pulldown'];
  const make = (exercises: unknown) => {
    const { gemini, seen } = planning(() => ({ exercises }));
    return service.create(['lat_pulldown_machine'], answers({ minutes: 20 }), gemini).then(w => ({ workout: ok(w), seen }));
  };

  it('keeps a good plan in its order, with names from our own data', async () => {
    const { workout, seen } = await make(
      ids
        .slice(0, 3)
        .reverse()
        .map(id => line(id, { name: 'Something else' })),
    );
    expect(workout.source).toBe('gemini');
    expect(workout.exercises.map(e => e.id)).toEqual(ids.slice(0, 3).reverse());
    expect(workout.exercises[2]).toMatchObject({
      name: 'Lat Pulldown',
      machine: 'lat_pulldown_machine',
      sets: 3,
      amount: 10,
      restSeconds: 60,
    });
    expect(Object.keys(seen.list![0]!).sort()).toEqual(['id', 'level', 'machine', 'measure', 'muscles', 'name']);
  });

  it('drops invented ids, duplicates and unreasonable numbers', async () => {
    const { workout } = await make([
      line('flux-press'),
      line(ids[0]!),
      line(ids[0]!),
      line(ids[1]!, { sets: 40 }),
      line(ids[2]!, { amount: 500 }),
      line(ids[1]!),
      line(ids[3]!, { rest_seconds: -5 }),
      line(ids[3]!, { sets: 2.5 }),
      line(ids[2]!),
      'nonsense',
    ]);
    expect(workout.source).toBe('gemini');
    expect(workout.exercises.map(e => e.id)).toEqual([ids[0], ids[1], ids[2]]);
  });

  it.each([
    ['only invented exercises', { exercises: [line('flux-press'), line('warp-row'), line('ion-curl')] }],
    ['nonsense', 'hello'],
    ['nothing', null],
  ])('uses the simple plan after %s', async (_, answer) => {
    const { gemini } = planning(() => answer);
    const workout = ok(await service.create(['lat_pulldown_machine'], answers(), gemini));
    expect(workout.source).toBe('simple');
    expect(workout.exercises.length).toBeGreaterThanOrEqual(3);
  });

  it('uses the simple plan when Gemini is down', async () => {
    const { gemini } = planning(() => {
      throw new Error('down');
    });
    expect(ok(await service.create(['lat_pulldown_machine'], answers(), gemini)).source).toBe('simple');
  });

  it('fills the time when Gemini stops early, with machines it left out first', async () => {
    const machines = ['leg_press_machine', 'hack_squat_machine', 'chest_press_machine', 'exercise_bike', 'bench_press'];
    let first: string[] = [];
    const { gemini } = planning(list => {
      const cardio = list.find(c => c.measure === 'minutes')!;
      first = [
        ...list
          .filter(c => c.machine === 'leg_press_machine')
          .slice(0, 2)
          .map(c => c.id),
        cardio.id,
      ];
      return { exercises: first.map(id => line(id, id === cardio.id ? { sets: 1, amount: 6 } : {})) };
    });
    const { exercises, minutes, source } = ok(await service.create(machines, answers({ minutes: 45 }), gemini));
    const given = exercises.map(e => e.id);
    expect(source).toBe('gemini');
    expect(given.slice(0, 2)).toEqual(first.slice(0, 2));
    expect(given.at(-1)).toBe(first[2]);
    expect(new Set(given).size).toBe(given.length);
    expect(new Set(exercises.map(e => e.machine))).toEqual(new Set(machines));
    expect(minutes).toBeGreaterThan(37);
    expect(minutes).toBeLessThanOrEqual(45);
  });

  it('never goes far over the time', async () => {
    const { gemini } = planning(list => ({ exercises: list.map(c => line(c.id, { sets: 6, rest_seconds: 240 })) }));
    const workout = ok(await service.create(['dumbbell'], answers({ minutes: 60 }), gemini));
    expect(workout.minutes).toBeLessThanOrEqual(69);
  });
});

it('gives a sound result for every machine, goal, time and injury', async () => {
  const byId = new Map(all.map(e => [e.id, e]));
  const fake = new FakeGemini(0);
  const levels = ['beginner', 'intermediate', 'advanced'] as const;
  const problems: string[] = [];
  const cases = labels.flatMap(machine =>
    [null, ...INJURIES.filter(i => i !== 'heart')].flatMap(injury =>
      MINUTES.map((minutes, i) => ({ machine, injury, minutes, i })),
    ),
  );
  await Promise.all(
    cases.map(async ({ machine, injury, minutes, i }) => {
      const given = answers({ level: levels[i % 3], goal: GOALS[i], minutes, injuries: injury ? [injury] : [] });
      const workout = await service.create([machine], given, fake);
      const where = `${machine}/${injury}/${minutes}`;
      if (workout.status !== 'ok') {
        if (workout.status !== 'nothing_safe') problems.push(`${where}: ${workout.status}`);
        return;
      }
      if (!workout.exercises.length || workout.minutes > minutes * 1.15) problems.push(`${where}: ${workout.minutes} min`);
      for (const e of workout.exercises) {
        const known = byId.get(e.id);
        if (!known || known.name !== e.name) problems.push(`${where}: invented ${e.id}`);
        else if (injury && known.avoid_if!.includes(injury)) problems.push(`${where}: unsafe ${e.id}`);
      }
    }),
  );
  expect(cases).toHaveLength(69 * 9 * 4);
  expect(problems).toEqual([]);
});
