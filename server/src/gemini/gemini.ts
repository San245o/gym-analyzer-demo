import type { Station } from '../exercises.js';
import type { Answers, PlanCandidate } from '../workout/types.js';

export interface Decision {
  choice: string;
  probabilities: Record<string, number>;
  /** How likely each entry of also.json is, from 0 to 1, in the same order. Missing means nobody asked. */
  also?: number[];
}

export interface SecondLook {
  /** A label, or `not_sure`. */
  machine: string;
  guesses: string[];
}

/** Everything the server asks Gemini. The fake one answers without a key. */
export interface Gemini {
  decide(jpeg: Buffer): Promise<Decision>;
  /** How likely each station of a multi-gym is there, from 0 to 1. */
  stations(jpeg: Buffer, stations: Station[]): Promise<Record<string, number>>;
  lookAgain(jpeg: Buffer): Promise<SecondLook>;
  /** The answer is not trusted: the workout service checks it. */
  plan(candidates: PlanCandidate[], answers: Answers): Promise<unknown>;
}

/** Carries a status only. Never put a photo, an answer or a header into the message. */
export class GeminiError extends Error {
  constructor(readonly status: number | 'timeout' | 'network' | 'unreadable') {
    super(`Gemini: ${status}`);
  }
}
