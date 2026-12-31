import { setTimeout as wait } from 'node:timers/promises';
import type { Also, Questions, Station } from '../exercises.js';
import { simplePlan } from '../workout/simple-plan.js';
import type { Answers, PlanCandidate } from '../workout/types.js';
import { GeminiError, type Decision, type Gemini, type SecondLook } from './gemini.js';

const BASE = 'https://generativelanguage.googleapis.com/v1beta';
const NOT_SURE = 'not_sure';
/** For the second look and the plan. gemini-helium needed 17 to 50 seconds for these, this one under 3. */
const MODEL = 'gemini-3.5-flash-lite';
/**
 * The longest a person waits for each answer, in milliseconds, the retry included. Every one has
 * something to fall back on: a new try, three guesses to pick from, or the simple plan.
 */
const LIMITS = { decide: 20_000, stations: 12_000, lookAgain: 10_000, plan: 15_000 };

const HINTS: Partial<Record<Answers['goal'], string>> = {
  get_stronger: 'For strength: compound exercises first, 3 to 6 reps with long rests, at the level of the person where possible.',
  lose_fat: 'To lose fat: one exercise of kind "cardio" at the end if the list has one, short rests, 10 to 15 reps.',
  general_fitness: 'For general fitness: one exercise of kind "cardio" at the end if the list has one.',
};

interface Options {
  key: string;
  questions: Questions;
  labels: string[];
  /** Asked together with the machine: what else the photo shows. The photo counts only once. */
  also?: Also[];
  fetch?: typeof fetch;
  /** Pause before the one retry. */
  pause?: number;
  /** Another model than MODEL, to compare them. */
  model?: string;
  thinking?: 'minimal' | 'low';
  limits?: Partial<typeof LIMITS>;
  /** Gets one line for each request: model, result and time. Never a photo, an answer or the key. */
  log?: (line: string) => void;
}

export class RealGemini implements Gemini {
  private readonly limits: typeof LIMITS;

  constructor(private readonly options: Options) {
    this.limits = { ...LIMITS, ...options.limits };
  }

  async decide(jpeg: Buffer): Promise<Decision> {
    const { also = [], questions } = this.options;
    const extra = also.map(({ seen }, i) => [
      `also_${i}`,
      {
        type: 'noul',
        instructions: 'Look at the main subject of this photo and what belongs to it. Ignore other machines in the background.',
        criteria: { true_description: seen, false_description: 'That is not clearly visible at the main subject.' },
      },
    ]);
    const body = await this.post('decisions', this.limits.decide, {
      model: 'gemini-decision-2',
      input: [photo(jpeg)],
      questions: { ...questions, ...Object.fromEntries(extra) },
    });
    const answers = (body as { answers?: { machine?: Partial<Decision> } & Record<string, { noul?: unknown }> }).answers;
    const machine = answers?.machine;
    if (typeof machine?.choice !== 'string' || typeof machine.probabilities !== 'object') throw new GeminiError('unreadable');
    const share = (i: number) => {
      const noul = answers?.[`also_${i}`]?.noul;
      return typeof noul === 'number' ? noul : 0;
    };
    return {
      choice: machine.choice,
      probabilities: machine.probabilities,
      ...(also.length ? { also: also.map((_, i) => share(i)) } : {}),
    };
  }

  /** One yes or no question for each station. The photo counts only once. */
  async stations(jpeg: Buffer, stations: Station[]): Promise<Record<string, number>> {
    const questions = Object.fromEntries(
      stations.map(({ id, name, seen }) => [
        id,
        {
          type: 'noul',
          instructions:
            'The main subject of this photo is a multi-gym: one frame with several stations. ' +
            `Does that frame have this station: ${name}? Look at all its sides. Ignore other equipment in the background.`,
          criteria: { true_description: seen, false_description: 'No part of the frame looks like that.' },
        },
      ]),
    );
    const body = await this.post('decisions', this.limits.stations, {
      model: 'gemini-decision-2',
      input: [photo(jpeg)],
      questions,
    });
    const found = (body as { answers?: Record<string, { noul?: unknown }> }).answers ?? {};
    const shares = stations.map(({ id }) => [id, found[id]?.noul] as const);
    if (shares.some(([, share]) => typeof share !== 'number')) throw new GeminiError('unreadable');
    return Object.fromEntries(shares) as Record<string, number>;
  }

  async lookAgain(jpeg: Buffer): Promise<SecondLook> {
    const label = { type: 'string', enum: this.options.labels };
    const answer = (await this.ask(
      [
        photo(jpeg),
        {
          type: 'text',
          text:
            'Which gym machine or piece of equipment is the main subject of this photo? ' +
            'Judge by the parts and how they move, not by the pose of a person. ' +
            `Answer ${NOT_SURE} when the photo does not clearly show one of the listed machines. ` +
            'First say in "parts", in at most 30 words, where the pads are, where the grips are and which way they move. ' +
            'Always list the three most likely machines in "guesses", best first.\n\nThe machines:\n' +
            this.options.labels.map(name => `${name}: ${this.options.questions.machine.criteria[name]}`).join('\n'),
        },
      ],
      {
        type: 'object',
        properties: {
          parts: { type: 'string' },
          machine: { type: 'string', enum: [...this.options.labels, NOT_SURE] },
          guesses: { type: 'array', items: label, maxItems: 3 },
        },
        required: ['parts', 'machine', 'guesses'],
      },
      this.limits.lookAgain,
    )) as Partial<SecondLook>;
    if (typeof answer?.machine !== 'string') throw new GeminiError('unreadable');
    return { machine: answer.machine, guesses: Array.isArray(answer.guesses) ? answer.guesses : [] };
  }

  plan(candidates: PlanCandidate[], answers: Answers): Promise<unknown> {
    const text = [
      'You plan one gym workout. Pick exercises from the list and put them in a good order: big movements first, small muscles and core later.',
      'Rules:',
      '- Use only ids from the list, each at most once. Never mention an exercise or machine that is not in the list.',
      `- The whole workout, with sets and rests, must fit into ${answers.minutes} minutes. Count about 40 seconds for a set of reps and one minute to change machines.`,
      `- Use the time: about ${simplePlan(candidates, answers).length} exercises fit.`,
      '- Use as many different machines from the list as the time allows, before a second exercise on the same one.',
      answers.focus.length
        ? '- Share the time evenly between the parts of the body in "focus".'
        : '- Train the whole body: front of the legs, back, chest, back of the legs, shoulders, core, arms. Each once before a second one, and the back at least as often as the chest.',
      '- Never two exercises that are nearly the same, such as two kinds of curls or push-ups.',
      ...(HINTS[answers.goal] ? [`- ${HINTS[answers.goal]}`] : []),
      '- "amount" is counted in the "measure" of the exercise: reps for each set, seconds for each set, or minutes. With minutes, use 1 set.',
      '- Stay inside: sets 1 to 6, reps 3 to 30, seconds 10 to 90, minutes 3 to 45, rest_seconds 15 to 240.',
      '- "reason" is one short, simple sentence on why this exercise fits the person. No medical claims.',
      '',
      `Person: ${JSON.stringify({ level: answers.level, goal: answers.goal, focus: answers.focus, minutes: answers.minutes })}`,
      `Exercises: ${JSON.stringify(candidates)}`,
    ].join('\n');
    return this.ask(
      [{ type: 'text', text }],
      {
        type: 'object',
        properties: {
          exercises: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                sets: { type: 'integer' },
                amount: { type: 'integer' },
                rest_seconds: { type: 'integer' },
                reason: { type: 'string' },
              },
              required: ['id', 'sets', 'amount', 'rest_seconds', 'reason'],
            },
          },
        },
        required: ['exercises'],
      },
      this.limits.plan,
    );
  }

  private async ask(input: object[], schema: object, limit: number): Promise<unknown> {
    const body = (await this.post('interactions', limit, {
      model: this.options.model ?? MODEL,
      // Google keeps nothing of this request for later.
      store: false,
      input,
      generation_config: { thinking_level: this.options.thinking ?? 'minimal' },
      response_format: { type: 'text', mime_type: 'application/json', schema },
    })) as { steps?: { type: string; content?: { type: string; text?: string }[] }[] };
    const text = (body.steps ?? [])
      .filter(step => step.type === 'model_output')
      .flatMap(step => step.content ?? [])
      .map(part => (part.type === 'text' ? part.text ?? '' : ''))
      .join('');
    try {
      return JSON.parse(text);
    } catch {
      throw new GeminiError('unreadable');
    }
  }

  private async post(path: string, limit: number, body: { model: string; [field: string]: unknown }): Promise<unknown> {
    const start = Date.now();
    const log = (result: string) =>
      this.options.log?.(`Gemini ${path} (${body.model}): ${result}, ${((Date.now() - start) / 1000).toFixed(1)} s`);
    try {
      const answer = await this.send(path, limit, body);
      log('ok');
      return answer;
    } catch (error) {
      log(error instanceof GeminiError ? `failed, ${error.status}` : 'failed');
      throw error;
    }
  }

  /** Tries once more after 429 or 5xx. Both tries together stay inside the limit. */
  private async send(path: string, limit: number, body: object): Promise<unknown> {
    const send = this.options.fetch ?? fetch;
    const signal = AbortSignal.timeout(limit);
    for (let attempt = 0; ; attempt++) {
      let response: Response;
      try {
        response = await send(`${BASE}/${path}`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-goog-api-key': this.options.key },
          body: JSON.stringify(body),
          signal,
        });
      } catch (error) {
        throw new GeminiError((error as Error).name === 'TimeoutError' ? 'timeout' : 'network');
      }
      if (response.ok) {
        try {
          return await response.json();
        } catch {
          throw new GeminiError(signal.aborted ? 'timeout' : 'unreadable');
        }
      }
      await response.body?.cancel();
      const again = response.status === 429 || response.status >= 500;
      if (!again || attempt > 0) throw new GeminiError(response.status);
      const asked = Number(response.headers.get('retry-after')) * 1000;
      await wait(asked > 0 ? Math.min(asked, 5000) : this.options.pause ?? 1000);
    }
  }
}

const photo = (jpeg: Buffer) => ({ type: 'image', data: jpeg.toString('base64'), mime_type: 'image/jpeg' });
