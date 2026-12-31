import type { Also, Station } from '../exercises.js';
import type { Gemini, SecondLook } from '../gemini/gemini.js';
import { Limit } from './limit.js';
import { cleanPhoto } from './photo.js';

/** From here on the Decisions API decides alone. People find it more annoying to be asked than to correct a machine. */
export const DECIDES_FROM = 0.5;
/** Below that, the second model may settle it, but only for a machine the first one thought possible too. */
export const POSSIBLE_FROM = 0.15;

/** With three brands of multi-gym, stations that were there got 0.40 or more, the others 0.32 or less. */
export const STATION_FROM = 0.4;

/** What else is in the photo has to be clear: a machine that is not there gives a wrong workout. */
export const ALSO_FROM = 0.6;

export type Detection = ({ status: 'sure'; machine: string; also?: string[] } | { status: 'unsure'; guesses: string[] }) & {
  /** What the Decisions API gave its best three, "other" included, and "+" with what else it saw. For tests with real photos. */
  scores: Record<string, number>;
};

export class DetectionService {
  private readonly limit = new Limit(4);

  constructor(private readonly labels: string[], private readonly parts: Station[] = [], private readonly pairs: Also[] = []) {}

  /** The stations of the multi-gym in a photo. The person can still change them. */
  stations(photo: Buffer, gemini: Gemini) {
    return this.limit.run(async () => {
      const scores = await gemini.stations(await cleanPhoto(photo), this.parts);
      return { stations: this.parts.map(({ id }) => id).filter(id => (scores[id] ?? 0) >= STATION_FROM), scores };
    });
  }

  /** Nothing is stored or logged here: the photo lives only as long as this call. */
  identify(photo: Buffer, gemini: Gemini): Promise<Detection> {
    return this.limit.run(async () => {
      const jpeg = await cleanPhoto(photo);
      const { choice, probabilities, also = [] } = await gemini.decide(jpeg);
      const best = Object.entries(probabilities).sort((a, b) => b[1] - a[1]);
      const scores = Object.fromEntries(best.slice(0, 3).map(([label, share]) => [label, Math.round(share * 100) / 100]));
      const share = (label: string) => probabilities[label] ?? 0;
      const sure = (machine: string): Detection => {
        const asked = this.pairs.flatMap((pair, i) =>
          pair.with.includes(machine) && this.known(pair.add) ? [{ label: pair.add, share: also[i] ?? 0 }] : [],
        );
        for (const { label, share: there } of asked) scores[`+${label}`] = Math.round(there * 100) / 100;
        const found = asked.filter(one => one.share >= ALSO_FROM).map(one => one.label);
        return { status: 'sure', machine, ...(found.length ? { also: found } : {}), scores };
      };
      if (this.known(choice) && share(choice) >= DECIDES_FROM) return sure(choice);

      const ranked = best.map(([label]) => label).filter(label => this.known(label));
      let second: SecondLook;
      try {
        second = await gemini.lookAgain(jpeg);
      } catch {
        // The first answer still gives three guesses to pick from.
        return { status: 'unsure', guesses: ranked.slice(0, 3), scores };
      }
      // "Not in the list" before every machine is a warning: then no weak match is good enough.
      const listed = best[0]?.[0] !== 'other';
      if (listed && this.known(second.machine) && (second.machine === choice || share(second.machine) >= POSSIBLE_FROM))
        return sure(second.machine);
      // The two do not agree, so this one is tricky and a person has the last word.
      // What the Decisions API thought possible comes first, as it is the one that decides elsewhere.
      const possible = ranked.filter(label => share(label) >= POSSIBLE_FROM);
      const guesses = [...new Set([...possible, second.machine, ...second.guesses, ...ranked])].filter(label =>
        this.known(label),
      );
      return { status: 'unsure', guesses: guesses.slice(0, 3), scores };
    });
  }

  private known(label: string) {
    return this.labels.includes(label);
  }
}
