import { describe, expect, it } from 'vitest';
import { readExercises, readQuestions, readStations, type Exercise } from '../src/exercises.js';
import { GeminiError, type Gemini } from '../src/gemini/gemini.js';
import { findCandidates } from '../src/workout/candidates.js';
import { GOALS, INJURIES, MINUTES, type Answers, type Candidate, type Workout } from '../src/workout/types.js';
import { MOVES, NOTE_LENGTH } from '../src/workout/note.js';
import { kind } from '../src/workout/simple-plan.js';
import { forPlan, WorkoutService } from '../src/workout/workout.service.js';

const all = readExercises();
const { labels, names } = readQuestions();
const answers = (more: Partial<Answers> = {}): Answers => ({
  level: 'advanced',
  goal: 'build_muscle',
  focus: [],
  minutes: 45,
  injuries: [],
  ...more,
});
/** A Gemini that makes this out of every note. */
const reading = (answer: unknown) => {
  const seen: unknown[][] = [];
  const readNote = async (...given: unknown[]) => {
    seen.push(given);
    if (answer instanceof Error) throw answer;
    return answer;
  };
  return { gemini: { readNote } as unknown as Gemini, seen };
};
const ok = (workout: Workout) => {
  if (workout.status !== 'ok') throw new Error(workout.status);
  return workout;
};
const service = new WorkoutService(all, readStations(), names);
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
  what: 'Trains your chest.',
  how: ['Lie down.', 'Press.'],
  ...more,
});

describe('multi-gym', () => {
  const offered = (stations?: string[]) =>
    (service as unknown as { candidates: (...given: unknown[]) => Candidate[] })
      .candidates(['multi_gym'], answers(), stations)
      .filter(c => c.machine === 'multi_gym')
      .map(c => c.exercise.id);
  const of = (...ids: string[]) =>
    readStations()
      .filter(({ id }) => ids.includes(id))
      .flatMap(({ exercises }) => exercises)
      .sort();

  it('offers only what the ticked stations can do', () => {
    expect(offered(['leg_curl', 'lat_pulldown']).sort()).toEqual(of('leg_curl', 'lat_pulldown'));
  });
  it('counts on the usual stations when an older app sends none', () => {
    expect(offered().sort()).toEqual(of('chest_press', 'lat_pulldown', 'leg_extension'));
  });
  it('has 3D exercises for every station', () => {
    const known = new Set(all.map(e => e.id));
    for (const { id, exercises } of readStations())
      expect([id, exercises.length > 0 && exercises.every(e => known.has(e))]).toEqual([id, true]);
  });
});

describe('safety rules', () => {
  it('makes no workout for heart or blood pressure, and does not ask Gemini', async () => {
    const { gemini, seen } = reading({});
    const given = answers({ injuries: ['heart'] });
    expect(await service.create(['dumbbell'], given, 'More arms', gemini)).toEqual({ status: 'doctor' });
    expect(seen).toEqual([]);
    expect(service.firstGuess(['dumbbell'], given)).toBeNull();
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
    expect(await new WorkoutService(data).create(['bench'], answers({ injuries: ['wrist'] }))).toEqual({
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
    expect(on('ghd_machine', 'advanced')).toEqual([
      'glute-ham-raise',
      'ghd-back-extension',
      'ghd-sit-up',
      'short-range-ghd-back-extension',
    ]);
    expect(new Set(on('ghd_machine', 'beginner'))).toEqual(new Set(['short-range-ghd-back-extension', 'bodyweight']));
    expect(on('ab_roller', 'beginner').slice(0, 2)).toEqual(['short-ab-wheel-rollout-to-a-wall', 'bodyweight']);
  });
});

it('needs no Gemini, and takes every text from our own data', async () => {
  const workout = ok(await service.create(['lat_pulldown_machine'], answers({ minutes: 20 })));
  expect(workout.source).toBe('gemini');
  expect(workout.note).toBeUndefined();
  for (const e of workout.exercises) {
    const known = all.find(({ id }) => id === e.id)!;
    expect(e).toMatchObject({ name: known.name, reason: known.what, how: known.how });
    expect(e.how.length).toBeGreaterThanOrEqual(2);
  }
});

describe('the rules', () => {
  const gym = [
    'hip_abduction_adduction_machine',
    'dip_chin_assist_machine',
    'dumbbell',
    'lat_pulldown_machine',
    'leg_extension_machine',
    'seated_leg_curl_machine',
    'chest_press_machine',
    'chest_fly_machine',
    'squat_rack',
    'smith_machine',
    'exercise_bike',
    'stepmill',
    'lateral_raises_machine',
  ];
  const main = (w: { exercises: { muscles: { name: string }[] }[] }) => w.exercises.map(e => e.muscles[0]!.name);
  const make = async (more: Partial<Answers>, machines = gym) => ok(await service.create(machines, answers(more)));

  it.each([
    ['everything', gym],
    ['a small gym', ['treadmill', 'exercise_bike', 'dumbbell', 'multi_gym']],
    ['only the stairs', ['stepmill']],
  ])('ends with cardio to lose fat, with %s', async (_, machines) => {
    for (const focus of [[], ['chest']] as Answers['focus'][]) {
      const { exercises } = await make({ level: 'beginner', goal: 'lose_fat', minutes: 30, focus }, machines);
      expect(exercises.filter(e => e.measure === 'minutes')).toHaveLength(1);
      expect(exercises.at(-1)!.measure).toBe('minutes');
    }
  });

  it('trains the whole body, and the back as often as the chest', async () => {
    const muscles = main(await make({ level: 'beginner' }));
    const count = (...wanted: string[]) => muscles.filter(m => wanted.includes(m)).length;
    expect(count('Quads')).toBeGreaterThan(0);
    expect(count('Glutes', 'Hamstrings')).toBeGreaterThan(0);
    expect(count('Front Delts', 'Side Delts', 'Rear Delts')).toBeGreaterThan(0);
    expect(count('Lats', 'Upper Back')).toBeGreaterThanOrEqual(count('Chest'));
  });

  it('gives heavy sets of compound exercises to get stronger', async () => {
    const { exercises } = await make({ goal: 'get_stronger', minutes: 60 });
    expect(exercises.length).toBeGreaterThanOrEqual(4);
    for (const e of exercises.slice(0, 4)) {
      expect(e.muscles.filter(m => m.share >= 0.6).length).toBeGreaterThan(1);
      expect(e).toMatchObject({ measure: 'reps', sets: 4 });
      expect(e.amount).toBeLessThanOrEqual(6);
    }
  });

  it('has no two exercises of one kind when there are others', async () => {
    for (const focus of [[], ['arms'], ['back', 'arms']] as Answers['focus'][]) {
      const list = findCandidates(all, gym, answers({ focus })).map(forPlan);
      const { exercises } = await make({ focus, level: 'intermediate' });
      const kinds = exercises.map(e => kind(list.find(c => c.id === e.id)!));
      expect(new Set(kinds).size).toBeGreaterThanOrEqual(kinds.length - 1);
    }
    const same = (a: string, b: string, muscle: string) =>
      expect(kind({ name: a, muscles: [muscle] })).toBe(kind({ name: b, muscles: [muscle] }));
    same('Dumbbell Curl', 'Seated Dumbbell Curl', 'Biceps');
    same('Push Up', 'Bodyweight Knee Push Ups', 'Chest');
    expect(kind({ name: 'Machine Pec Fly', muscles: ['Chest'] })).not.toBe(
      kind({ name: 'Machine Chest Press', muscles: ['Chest'] }),
    );
  });

  it('fills the time with bodyweight exercises when the machines cannot', async () => {
    const one = await make({ level: 'beginner' }, ['lat_pulldown_machine']);
    expect(one.minutes).toBeGreaterThan(34);
    expect(one.exercises.filter(e => e.machine).length).toBeGreaterThan(0);
    expect(one.exercises.filter(e => !e.machine).every(e => e.added === 'bodyweight')).toBe(true);
  });

  it('gives beginners no barbell lifts that are harder than a squat', () => {
    const level = (id: string) => all.find(e => e.id === id)!.level;
    expect([level('pause-squat'), level('barbell-rack-pull'), level('stair-climber')]).toEqual([
      'intermediate',
      'intermediate',
      'beginner',
    ]);
    expect(all.find(e => e.id === 'assault-bike')!.machines).toEqual(['air_bike']);
  });
});

describe('more instructions', () => {
  const gym = ['dumbbell', 'lat_pulldown_machine', 'leg_press_machine', 'chest_press_machine', 'squat_rack', 'treadmill'];
  const make = async (found: unknown, more: Partial<Answers> = {}, text = 'my note') =>
    service.create(gym, answers(more), text, reading(found).gemini);
  const exercises = (workout: Workout) => ok(workout).exercises.map(e => all.find(({ id }) => id === e.id)!);

  it('shows Gemini only the text and the names of the machines', async () => {
    const { gemini, seen } = reading({});
    await service.create(['dumbbell', 'treadmill'], answers({ injuries: ['knee'] }), 'More arms', gemini);
    expect(seen).toEqual([['More arms', { dumbbell: names.dumbbell, treadmill: names.treadmill }]]);
  });

  it('leaves out what the person does not want', async () => {
    const workout = await make({ moves_not_wanted: ['squats'], leave_out: ['chest'], machines_not_wanted: ['dumbbell'] });
    for (const e of exercises(workout)) {
      expect(e.name).not.toMatch(/squat/i);
      expect(e.muscles[0]!.name).not.toBe('Chest');
    }
    expect(ok(workout).exercises.map(e => e.machine)).not.toContain('dumbbell');
    expect(ok(workout).note).toEqual({
      read: true,
      used: ['No exercises for your chest', 'No squats', `Without: ${names.dumbbell}`],
    });
  });

  it('takes no legs as no lower body, unless the glutes are wanted', async () => {
    const main = async (found: object) => exercises(await make(found, { focus: ['legs'] })).map(e => e.muscles[0]!.name);
    for (const muscle of ['Quads', 'Hamstrings', 'Glutes', 'Calves'])
      expect(await main({ leave_out: ['legs'] })).not.toContain(muscle);
    expect(await main({ leave_out: ['legs'], train_more: ['glutes'] })).toContain('Glutes');
  });

  it('puts in what the person asks for, also next to another focus', async () => {
    const found = { moves_wanted: ['rows', 'planks', 'push_ups'], cardio: 'wanted', machines_wanted: ['leg_press_machine'] };
    for (const focus of [[], ['chest']] as Answers['focus'][]) {
      const workout = await make(found, { focus, level: 'beginner' });
      const list = exercises(workout);
      for (const move of ['rows', 'planks', 'push_ups'] as const) expect(list.some(e => MOVES[move].test(e.name))).toBe(true);
      expect(list.at(-1)!.measure).toBe('minutes');
      expect(ok(workout).exercises.map(e => e.machine)).toContain('leg_press_machine');
      expect(ok(workout).minutes).toBeLessThanOrEqual(45);
      expect(ok(workout).note!.used).toEqual([
        'With rows',
        'With planks',
        'With push ups',
        `Uses: ${names.leg_press_machine}`,
        'With cardio',
      ]);
    }
  });

  it('trains more of a part without forgetting the rest', async () => {
    const back = (w: Workout) => exercises(w).filter(e => ['Lats', 'Upper Back'].includes(e.muscles[0]!.name)).length;
    for (const minutes of [20, 30, 45, 60] as const) {
      const more = await make({ train_more: ['back'] }, { minutes });
      expect(back(more)).toBeGreaterThan(back(await make({}, { minutes })));
      expect(exercises(more).some(e => e.muscles[0]!.name === 'Quads')).toBe(true);
    }
  });

  it('is careful with pain in the note, and stops for a doctor', async () => {
    const workout = await make({ pain: ['knee'] });
    for (const e of exercises(workout)) expect(e.avoid_if).not.toContain('knee');
    expect(ok(workout).note!.used).toEqual(['Careful with your knee']);
    expect(await make({ see_doctor: true })).toEqual({ status: 'doctor' });
  });

  it.each([new GeminiError(503), 'hello', null])(
    'still makes a workout when Gemini says %s, and looks for pain itself',
    async bad => {
      const workout = await make(bad, {}, 'My knee hurts');
      for (const e of exercises(workout)) expect(e.avoid_if).not.toContain('knee');
      expect(ok(workout).note).toEqual({ read: false, used: ['Careful with your knee'] });
      expect(await make(bad, {}, 'I have high blood pressure')).toEqual({ status: 'doctor' });
    },
  );

  it('ignores words it does not know, so nothing can be invented', async () => {
    const found = {
      moves_wanted: ['flux_press'],
      machines_wanted: ['warp_machine', 7],
      train_more: 'back',
      cardio: 'maybe',
      x: 1,
    };
    expect(ok(await make(found)).note).toEqual({ read: true, used: [] });
  });

  it('says so when a wish cannot come true', async () => {
    const workout = await make({ moves_wanted: ['jumps'] }, { injuries: ['knee'] });
    expect(exercises(workout).some(e => MOVES.jumps.test(e.name))).toBe(false);
    expect(ok(workout).note!.used).toEqual(['Jumps do not fit your machines and answers']);
  });

  it('knows real exercises for every movement', () => {
    for (const [move, pattern] of Object.entries(MOVES))
      expect([move, all.some(e => pattern.test(e.name))]).toEqual([move, true]);
    expect(NOTE_LENGTH).toBe(300);
  });
});

it('gives a sound result for every machine, goal, time and injury', async () => {
  const byId = new Map(all.map(e => [e.id, e]));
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
      const workout = await service.create([machine], given);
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
