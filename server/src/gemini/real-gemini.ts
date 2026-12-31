import { setTimeout as wait } from 'node:timers/promises';
import type { Answers, PlanCandidate } from '../workout/types.js';
import { GeminiError, type Decision, type Gemini, type SecondLook } from './gemini.js';

const BASE = 'https://generativelanguage.googleapis.com/v1beta';
const NOT_SURE = 'not_sure';

interface Options {
  key: string;
  questions: object;
  labels: string[];
  fetch?: typeof fetch;
  /** Pause before the one retry. */
  pause?: number;
}

export class RealGemini implements Gemini {
  constructor(private readonly options: Options) {}

  async decide(jpeg: Buffer): Promise<Decision> {
    const body = await this.post('decisions', 20_000, {
      model: 'gemini-decision-2',
      input: [photo(jpeg)],
      questions: this.options.questions,
    });
    const machine = (body as { answers?: { machine?: Partial<Decision> } }).answers?.machine;
    if (typeof machine?.choice !== 'string' || typeof machine.probabilities !== 'object') throw new GeminiError('unreadable');
    return { choice: machine.choice, probabilities: machine.probabilities };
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
            'Always list the three most likely machines in "guesses", best first.',
        },
      ],
      {
        type: 'object',
        properties: {
          machine: { type: 'string', enum: [...this.options.labels, NOT_SURE] },
          guesses: { type: 'array', items: label, maxItems: 3 },
        },
        required: ['machine', 'guesses'],
      },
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
      '- "amount" is counted in the "measure" of the exercise: reps for each set, seconds for each set, or minutes. With minutes, use 1 set.',
      '- Stay inside: sets 1 to 6, reps 3 to 30, seconds 10 to 90, minutes 3 to 45, rest_seconds 15 to 240.',
      '- "reason" is one short, simple sentence on why this exercise fits the person. No medical claims.',
      '',
      `Person: ${JSON.stringify({ level: answers.level, goal: answers.goal, focus: answers.focus, minutes: answers.minutes })}`,
      `Exercises: ${JSON.stringify(candidates)}`,
    ].join('\n');
    return this.ask([{ type: 'text', text }], {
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
    });
  }

  private async ask(input: object[], schema: object): Promise<unknown> {
    const body = (await this.post('interactions', 45_000, {
      model: 'gemini-helium',
      // Google keeps nothing of this request for later.
      store: false,
      input,
      generation_config: { thinking_level: 'low' },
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

  /** Tries once more after 429 or 5xx. */
  private async post(path: string, limit: number, body: object): Promise<unknown> {
    const send = this.options.fetch ?? fetch;
    for (let attempt = 0; ; attempt++) {
      let response: Response;
      try {
        response = await send(`${BASE}/${path}`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-goog-api-key': this.options.key },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(limit),
        });
      } catch (error) {
        throw new GeminiError((error as Error).name === 'TimeoutError' ? 'timeout' : 'network');
      }
      if (response.ok) {
        try {
          return await response.json();
        } catch {
          throw new GeminiError('unreadable');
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
