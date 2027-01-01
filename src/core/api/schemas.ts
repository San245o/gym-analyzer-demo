import { z } from 'zod';

/** Label and name of every machine the server knows, and the stations a multi-gym can have. */
export const machinesSchema = z.object({
  machines: z.record(z.string().min(1)).refine(names => Object.keys(names).length > 0),
  stations: z
    .array(z.object({ id: z.string(), name: z.string(), usual: z.boolean() }))
    .min(1)
    .optional(),
});

export const statusSchema = z.object({ ok: z.literal(true), hasKey: z.boolean() });

/** Any name is fine here: the server may know more machines than this app. The app leaves those out. */
export const detectionSchema = z.discriminatedUnion('status', [
  // `also`: what else is in the photo, such as kettlebells below the dumbbells. Older servers leave it out.
  z.object({ status: z.literal('sure'), machine: z.string(), also: z.array(z.string()).optional() }),
  z.object({ status: z.literal('unsure'), guesses: z.array(z.string()) }),
]);

export const stationsSchema = z.object({ stations: z.array(z.string()) });

export const exerciseSchema = z.object({
  id: z.string(),
  name: z.string(),
  machine: z.string().nullable(),
  added: z.enum(['other_machine', 'bodyweight']).nullable(),
  measure: z.enum(['reps', 'seconds', 'minutes']),
  sets: z.number(),
  amount: z.number(),
  restSeconds: z.number(),
  /** What the exercise trains. */
  reason: z.string(),
  /** How to do it. Older servers leave it out. */
  how: z.array(z.string()).optional(),
  muscles: z.array(z.object({ name: z.string(), share: z.number() })),
  mistakes: z.array(z.object({ id: z.string(), label: z.string(), region: z.string() })),
});

export const workoutSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('doctor') }),
  z.object({ status: z.literal('nothing_safe') }),
  z.object({
    status: z.literal('ok'),
    short: z.boolean(),
    minutes: z.number(),
    exercises: z.array(exerciseSchema).min(1),
    /** What came of the person's own instructions. `read` is false when Gemini did not answer. */
    note: z.object({ read: z.boolean(), used: z.array(z.string()) }).optional(),
  }),
]);

export const firstGuessSchema = z.object({ id: z.string().nullable() });

export type WorkoutExercise = z.infer<typeof exerciseSchema>;
export type Workout = z.infer<typeof workoutSchema>;
