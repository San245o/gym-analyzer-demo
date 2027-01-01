import type { Station } from '../exercises.js';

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
  /** What the person wrote, as settings. `machines`: label and name. The answer is not trusted: the workout service checks it. */
  readNote(text: string, machines: Record<string, string>): Promise<unknown>;
}

/** Carries a status only. Never put a photo, an answer or a header into the message. */
export class GeminiError extends Error {
  constructor(readonly status: number | 'timeout' | 'network' | 'unreadable') {
    super(`Gemini: ${status}`);
  }
}
