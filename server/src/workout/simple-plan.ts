import { MOVES } from './note.js';
import { MUSCLES, type Answers, type PlanCandidate, type PlanItem } from './types.js';

type Dose = Pick<PlanItem, 'sets' | 'amount' | 'restSeconds'>;
type Goal = Answers['goal'];
type Part = Answers['focus'][number] | 'cardio' | 'other';

/** Repetitions for each set, and seconds of rest. */
const REPS: Record<Goal, Record<'compound' | 'isolation', { reps: number; rest: number }>> = {
  build_muscle: { compound: { reps: 10, rest: 90 }, isolation: { reps: 12, rest: 60 } },
  get_stronger: { compound: { reps: 5, rest: 150 }, isolation: { reps: 8, rest: 90 } },
  lose_fat: { compound: { reps: 12, rest: 45 }, isolation: { reps: 15, rest: 40 } },
  general_fitness: { compound: { reps: 12, rest: 60 }, isolation: { reps: 12, rest: 60 } },
};
/** Minutes of cardio by minutes of workout. The other goals get none, unless there is nothing else. */
const CARDIO: Partial<Record<Goal, Record<number, number>>> = {
  lose_fat: { 20: 8, 30: 10, 45: 15, 60: 20 },
  general_fitness: { 20: 5, 30: 6, 45: 10, 60: 12 },
};

/** What a main muscle counts for in a full-body workout. Everything else is an extra. */
const PARTS: Record<string, Part> = {
  Quads: 'legs',
  Hamstrings: 'glutes',
  Glutes: 'glutes',
  Lats: 'back',
  'Upper Back': 'back',
  Chest: 'chest',
  'Front Delts': 'shoulders',
  'Side Delts': 'shoulders',
  'Rear Delts': 'shoulders',
  Biceps: 'arms',
  Triceps: 'arms',
  Core: 'core',
  Obliques: 'core',
};
/** The order in which a full-body workout is filled: every part once before a second time, and back before chest. */
const FULL_BODY: Part[] = [
  'legs',
  'back',
  'chest',
  'glutes',
  'shoulders',
  'back',
  'core',
  'arms',
  'legs',
  'chest',
  'arms',
  'other',
];
const SMALL = [
  'Biceps',
  'Triceps',
  'Forearms',
  'Calves',
  'Side Delts',
  'Rear Delts',
  'Tibialis',
  'Neck',
  'Abductors',
  'Adductors',
];
const CORE = ['Core', 'Obliques'];
const HEAVY = ['barbell', 'squat_rack', 'bench_press', 'trap_bar'];
const WEIGHTS = [...HEAVY, 'dumbbell', 'kettlebell', 'ez_bar'];
/** What the list says instead of a machine. */
export const BODYWEIGHT = 'bodyweight';
const LEVELS = ['beginner', 'intermediate', 'advanced'];
/** The basics of every gym, as `kind` writes them. The library also has many odd variants. */
const BASICS =
  /^((bent over |cable |t )?row|squat|(romanian )?deadlift|(incline )?(bench|chest) pres|shoulder pres|pullup|pulldown|(degree )?leg pres|hip thrust|glute bridge|pushup|dip|lateral raise|curl|(tricep )?(extension|pushdown)|plank|crunche?|dead bug) /;
const ODD =
  /single|alternating|one[- ]arm|tempo|banded|box|curtsy|isometric|hold|deficit|walking|pullover|behind|high incline|slow|toes out|short range|narrow.stance|twist|march|only/i;
/** Most exercises of one kind, such as pulldowns, when there is nothing else to do. */
const MOST_ALIKE = 3;

/** Seconds for one exercise, one minute for the change of machine included. */
export function duration(item: Dose, measure: PlanCandidate['measure']) {
  if (measure === 'minutes') return item.sets * item.amount * 60 + 60;
  const work = measure === 'seconds' ? item.amount : 40;
  return item.sets * work + (item.sets - 1) * item.restSeconds + 60;
}

/** A name without grip, stance and equipment. "Seated Dumbbell Curl" and "Dumbbell Curl" are the same to a body. */
export function kind({ name, muscles }: Pick<PlanCandidate, 'name' | 'muscles'>) {
  const words = name
    .toLowerCase()
    .replace(/push[- ]?ups?|press-ups?/g, 'pushup')
    .replace(/(pull|chin)[- ]?ups?/g, 'pullup')
    .replace(/pulldowns?/g, 'pulldown')
    .replace(/\bflys?\b|\bflies\b|pec deck/g, 'fly')
    .replace(/\bpec\b/g, 'chest')
    .replace(/overhead press|military press/g, 'shoulder press')
    .replace(
      /\b(dumbbells?|barbell|kettlebell|ez[- ]bar|cable|machine|smith|lever|band|bodyweight|suspension|hammer strength|selectorized|plate loaded|seated|standing|lying|laying|kneeling|knee|single|double|one|arms?|legs?(?= (curl|extension|press))|alternating|bilateral|unilateral|cross[- ]body|wide|narrow|close|neutral|reverse|grip|hands?|assisted|elevated|lat|lateral(?= wide)|with .*|high|low|pause|bar|straight bar|goblet|sumo|front(?= squat)|box|heels|iso-lateral|tempo|stance|leaning forward|toes out|short range|behind the back)\b/g,
      ' ',
    )
    .replace(/s\b|[^a-z]+/g, ' ')
    .replace(/ +/g, ' ')
    .trim();
  return `${words} ${muscles[0]}`;
}

function partOf(candidate: PlanCandidate, focus: Answers['focus']): Part {
  if (candidate.kind === 'cardio') return 'cardio';
  // Rolling loosens a muscle, it does not train it.
  if (/foam roll/i.test(candidate.name)) return 'other';
  if (!focus.length) return PARTS[candidate.muscles[0]!] ?? 'other';
  for (const muscle of candidate.muscles) {
    const part = focus.find(one => MUSCLES[one].includes(muscle));
    if (part) return part;
  }
  return 'other';
}

function dose(candidate: PlanCandidate, answers: Answers): Dose {
  const beginner = answers.level === 'beginner';
  if (candidate.measure === 'minutes') {
    const minutes =
      (CARDIO[answers.goal] ?? (answers.wishes?.cardio ? CARDIO.lose_fat : undefined))?.[answers.minutes] ??
      (answers.minutes <= 30 ? 6 : 10);
    return { sets: 1, amount: minutes, restSeconds: 60 };
  }
  const rule = REPS[answers.goal][candidate.kind === 'compound' ? 'compound' : 'isolation'];
  const strong = answers.goal === 'get_stronger' && candidate.kind === 'compound' && !beginner;
  // Long rests eat up a short workout, so it gets one set less instead of only two exercises.
  const short = answers.minutes <= 30;
  const sets = strong && !short ? 4 : 3;
  if (candidate.measure === 'seconds') return { sets, amount: beginner ? 20 : 40, restSeconds: 45 };
  // A beginner still learns the movement, and nobody trains the core with five repetitions.
  if (CORE.includes(candidate.muscles[0]!)) return { sets: 3, amount: 12, restSeconds: 45 };
  return {
    sets,
    amount: beginner ? Math.max(8, rule.reps) : rule.reps,
    restSeconds: strong && short ? 105 : rule.rest,
  };
}

/**
 * Puts a workout together by fixed rules, so it is always balanced: cardio when the goal needs it,
 * every big part of the body before a second exercise for one, no two of a kind, many machines.
 * What the note of the person asks for comes before all that.
 */
export function simplePlan(candidates: PlanCandidate[], answers: Answers): PlanItem[] {
  const { more = [], moves = [], machines = [], cardio = false } = answers.wishes ?? {};
  const left = candidates.map(candidate => ({
    candidate,
    part: partOf(candidate, answers.focus),
    kind: candidate.kind === 'cardio' ? 'cardio' : kind(candidate),
  }));
  type Option = (typeof left)[number];
  const picked: { option: Option; item: PlanItem }[] = [];
  const seen = new Map<string, number>();
  const count = (key: string) => seen.get(key) ?? 0;
  let time = answers.minutes * 60;
  const size = ({ candidate }: Option) => dose(candidate, answers);

  const strength = answers.goal === 'get_stronger';
  const beginner = answers.level === 'beginner';
  const cost = ({ candidate, kind: alike }: Option) => {
    const { name, machine, muscles } = candidate;
    const main = muscles[0]!;
    const rules: [boolean, number][] = [
      [BASICS.test(`${alike} `), -1.25],
      [ODD.test(name), 1],
      [candidate.kind === 'isolation', strength ? 3 : 1],
      [strength && !beginner && HEAVY.includes(machine), -1.5],
      // Machines guide the movement, which helps in the first weeks.
      [beginner && WEIGHTS.includes(machine), 0.75],
      [['Forearms', 'Lower Back', 'Traps', 'Obliques'].includes(main), 1.5],
      // A push press also trains the arms, but it is no arm exercise.
      [Boolean(answers.focus.length) && !answers.focus.some(part => MUSCLES[part].includes(main)), 3],
      [/warm-?up|cool-?down|sprint/i.test(name), 5],
    ];
    return (
      rules.reduce((sum, [applies, points]) => sum + (applies ? points : 0), 0) +
      6 * count(`kind ${alike}`) +
      2 * count(main) +
      1.5 * count(machine) +
      0.4 * (LEVELS.indexOf(answers.level) - LEVELS.indexOf(candidate.level))
    );
  };
  /** Adds the best of these exercises that fits into the time. False when there is none. */
  const pick = (suits: (option: Option) => boolean, mostAlike = 1) => {
    const fits = left.filter(
      option =>
        suits(option) && count(`kind ${option.kind}`) < mostAlike && duration(size(option), option.candidate.measure) <= time,
    );
    if (!fits.length) return false;
    const option = fits.reduce((a, b) => (cost(b) < cost(a) ? b : a));
    const { candidate } = option;
    const mine = size(option);
    left.splice(left.indexOf(option), 1);
    time -= duration(mine, candidate.measure);
    for (const key of [option.part, `kind ${option.kind}`, candidate.muscles[0]!, candidate.machine])
      seen.set(key, count(key) + 1);
    picked.push({ option, item: { id: candidate.id, ...mine } });
    return true;
  };
  const take = (part: Part, mostAlike: number, onMachines?: boolean, newMachine = false) =>
    pick(
      option =>
        option.part === part &&
        (onMachines === undefined || onMachines === (option.candidate.machine !== BODYWEIGHT)) &&
        !(newMachine && count(option.candidate.machine)),
      mostAlike,
    );

  const asked = (test: (candidate: PlanCandidate) => boolean) => {
    if (!picked.some(({ option }) => test(option.candidate))) pick(option => test(option.candidate));
  };
  for (const move of moves) asked(({ name }) => MOVES[move].test(name));
  for (const wanted of machines) asked(({ machine }) => machine === wanted);

  const onlyCardio = !candidates.some(c => c.machine !== BODYWEIGHT && c.kind !== 'cardio');
  if (CARDIO[answers.goal] || cardio || onlyCardio) take('cardio', 1);
  const order: Part[] = answers.focus.length ? answers.focus : FULL_BODY;
  if (!answers.focus.length) {
    // What should get more comes once before and once after, so that it also works in a short workout.
    for (const part of more) take(part, 2, true);
    // The five big parts first. Then a small gym still gets to use each of its machines.
    for (const part of order.slice(0, 5)) take(part, 1, true);
    for (const part of more) take(part, 2, true);
    const unused = () =>
      left.filter(o => o.part !== 'cardio' && o.candidate.machine !== BODYWEIGHT && !count(o.candidate.machine));
    if (new Set(unused().map(o => o.candidate.machine)).size <= 2)
      for (const part of order) if (count(part) < 2 && unused().some(o => o.part === part)) take(part, 2, true, true);
  }
  const fill = (alike: number, onMachines: boolean) => {
    for (let added = true; added; ) {
      added = false;
      for (const part of order) {
        // Without a focus no part gets a third exercise while another one could still get its first.
        if (!answers.focus.length && count(part) > alike + ((more as Part[]).includes(part) ? 1 : 0)) continue;
        if (take(part, alike, onMachines)) added = true;
      }
    }
  };
  // More of one kind only when there is nothing else, for example with one machine. The machines in the photos come first.
  fill(1, true);
  fill(2, true);
  fill(1, false);
  fill(MOST_ALIKE, true);

  const place = ({ candidate }: Option) => {
    if (candidate.kind === 'cardio') return 4;
    if (CORE.includes(candidate.muscles[0]!)) return 3;
    if (SMALL.includes(candidate.muscles[0]!)) return 2;
    return candidate.kind === 'compound' ? 0 : 1;
  };
  const rank = (option: Option, n: number) => place(option) * 1000 + n;
  return picked
    .map(({ option, item }, n) => ({ item, rank: rank(option, n) }))
    .sort((a, b) => a.rank - b.rank)
    .map(({ item }) => item);
}
