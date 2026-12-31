import { z } from 'zod';
import { duration } from './simple-plan.js';
import type { Candidate, PlanItem } from './types.js';

const AMOUNT = { reps: [3, 30], seconds: [10, 90], minutes: [3, 45] } as const;
const shape = z.object({ exercises: z.array(z.unknown()) });
const item = z.object({
  id: z.string(),
  sets: z.number().int().min(1).max(6),
  amount: z.number().int(),
  rest_seconds: z.number().int().min(0).max(300),
  reason: z.string().trim().min(1),
});

/**
 * Keeps only what can be trusted: ids from the list, each once, with sensible numbers,
 * and no more than fits into the time.
 */
export function checkPlan(answer: unknown, candidates: Candidate[], minutes: number): PlanItem[] {
  const parsed = shape.safeParse(answer);
  if (!parsed.success) return [];
  const byId = new Map(candidates.map(c => [c.exercise.id, c.exercise]));
  const kept: PlanItem[] = [];
  // A little more than asked for is fine: the times are estimates.
  let time = minutes * 60 * 1.15;
  for (const raw of parsed.data.exercises) {
    const one = item.safeParse(raw);
    if (!one.success) continue;
    const { id, sets, amount, rest_seconds: restSeconds, reason } = one.data;
    const exercise = byId.get(id);
    if (!exercise || kept.some(k => k.id === id)) continue;
    const [least, most] = AMOUNT[exercise.measure];
    if (amount < least || amount > most) continue;
    const needs = duration({ sets, amount, restSeconds }, exercise.measure);
    if (needs > time) continue;
    time -= needs;
    kept.push({ id, sets, amount, restSeconds, reason: reason.length > 160 ? `${reason.slice(0, 157).trimEnd()}...` : reason });
  }
  return kept;
}
