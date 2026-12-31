import type { Gemini, SecondLook } from '../gemini/gemini.js';
import { Limit } from './limit.js';
import { cleanPhoto } from './photo.js';

export const SURE_FROM = 0.8;

export type Detection = { status: 'sure'; machine: string } | { status: 'unsure'; guesses: string[] };

export class DetectionService {
  private readonly limit = new Limit(4);

  constructor(private readonly labels: string[]) {}

  /** Nothing is stored or logged here: the photo lives only as long as this call. */
  identify(photo: Buffer, gemini: Gemini): Promise<Detection> {
    return this.limit.run(async () => {
      const jpeg = await cleanPhoto(photo);
      const { choice, probabilities } = await gemini.decide(jpeg);
      if (this.known(choice) && (probabilities[choice] ?? 0) >= SURE_FROM) return { status: 'sure', machine: choice };

      const ranked = Object.entries(probabilities)
        .filter(([label]) => this.known(label))
        .sort((a, b) => b[1] - a[1])
        .map(([label]) => label);
      let second: SecondLook;
      try {
        second = await gemini.lookAgain(jpeg);
      } catch {
        // The first answer still gives three guesses to pick from.
        return { status: 'unsure', guesses: ranked.slice(0, 3) };
      }
      // The second model names a machine even when it is only guessing, so a person has the last word.
      const guesses = [...new Set([second.machine, ...second.guesses, ...ranked])].filter(label => this.known(label));
      return { status: 'unsure', guesses: guesses.slice(0, 3) };
    });
  }

  private known(label: string) {
    return this.labels.includes(label);
  }
}
