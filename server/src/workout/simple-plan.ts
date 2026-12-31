import type { Answers, PlanCandidate, PlanItem } from './types.js';

type Dose = Pick<PlanItem, 'sets' | 'amount' | 'restSeconds'>;

const DOSES: Record<Answers['goal'], Dose> = {
  build_muscle: { sets: 3, amount: 10, restSeconds: 75 },
  get_stronger: { sets: 4, amount: 6, restSeconds: 120 },
  lose_fat: { sets: 3, amount: 14, restSeconds: 45 },
  general_fitness: { sets: 3, amount: 12, restSeconds: 60 },
};
const REASONS: Record<Answers['goal'], string> = {
  build_muscle: 'A steady weight here helps you build',
  get_stronger: 'Fewer reps with more weight train strength in your',
  lose_fat: 'Short rests keep your pulse up while you train your',
  general_fitness: 'A solid basic exercise for your',
};
const SMALL = ['Biceps', 'Triceps', 'Forearms', 'Calves', 'Core', 'Obliques', 'Side Delts', 'Rear Delts', 'Tibialis', 'Neck'];

/** Seconds for one exercise, one minute for the change of machine included. */
export function duration(item: Dose, measure: PlanCandidate['measure']) {
  if (measure === 'minutes') return item.sets * item.amount * 60 + 60;
  const work = measure === 'seconds' ? item.amount : 40;
  return item.sets * work + (item.sets - 1) * item.restSeconds + 60;
}

function dose(candidate: PlanCandidate, answers: Answers): Dose {
  if (candidate.measure === 'minutes') return { sets: 1, amount: answers.minutes <= 30 ? 6 : 10, restSeconds: 60 };
  const base = DOSES[answers.goal];
  const sets = answers.level === 'beginner' ? Math.min(3, base.sets) : base.sets;
  if (candidate.measure === 'seconds') return { sets, amount: answers.level === 'beginner' ? 20 : 40, restSeconds: 45 };
  return { ...base, sets, amount: answers.level === 'beginner' ? Math.max(8, base.amount) : base.amount };
}

/**
 * A sound plan without AI: new muscles and new machines first, big muscles before small ones.
 * With `start`, the start of a plan, it returns what still fits into the time after it.
 */
export function simplePlan(candidates: PlanCandidate[], answers: Answers, start: PlanItem[] = []): PlanItem[] {
  const left = candidates.filter(c => !start.some(item => item.id === c.id));
  const picked: { candidate: PlanCandidate; item: PlanItem }[] = [];
  const seen = new Map<string, number>();
  const count = (key: string) => seen.get(key) ?? 0;
  let time = answers.minutes * 60;
  const spend = (candidate: PlanCandidate, size: Dose) => {
    time -= duration(size, candidate.measure);
    for (const key of [candidate.muscles[0]!, candidate.machine, ...(candidate.measure === 'minutes' ? ['cardio'] : [])])
      seen.set(key, count(key) + 1);
  };
  for (const item of start) spend(candidates.find(c => c.id === item.id)!, item);
  while (left.length) {
    const cost = (c: PlanCandidate) =>
      3 * count(c.muscles[0]!) +
      2 * count(c.machine) +
      (SMALL.includes(c.muscles[0]!) ? 0.5 : 0) +
      3 * count(c.measure === 'minutes' ? 'cardio' : '');
    const best = left.reduce((a, b) => (cost(b) < cost(a) ? b : a));
    left.splice(left.indexOf(best), 1);
    const size = dose(best, answers);
    if (duration(size, best.measure) > time) {
      if (picked.length + start.length) break;
      continue;
    }
    spend(best, size);
    const reason =
      best.measure === 'minutes'
        ? 'Easy steady work that trains your heart and lungs.'
        : `${REASONS[answers.goal]} ${best.muscles[0]!.toLowerCase()}.`;
    picked.push({ candidate: best, item: { id: best.id, ...size, reason } });
  }
  const order = (c: PlanCandidate) => (c.measure === 'minutes' ? 2 : SMALL.includes(c.muscles[0]!) ? 1 : 0);
  return picked.sort((a, b) => order(a.candidate) - order(b.candidate)).map(p => p.item);
}
