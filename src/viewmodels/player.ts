import { z } from 'zod';

/** The language between the app and the 3D page. The other side is player/src/main.ts. */
export type PlayerCommand =
  | { do: 'load'; id: string; sex: 'male' | 'female'; shares: number[] }
  | { do: 'play' | 'pause' }
  | { do: 'speed'; value: number }
  | { do: 'muscle'; index: number }
  | { do: 'compare'; mistake: { id: string; region: string } | null; wrong: boolean }
  | { do: 'colors'; background: string; accent: string };

const eventSchema = z.discriminatedUnion('on', [
  z.object({ on: z.literal('ready') }),
  z.object({ on: z.literal('loaded'), id: z.string(), ms: z.number() }),
  z.object({ on: z.literal('failed'), reason: z.string() }),
  z.object({ on: z.literal('muscle'), index: z.number().int() }),
  z.object({ on: z.literal('fps'), value: z.number() }),
  z.object({ on: z.literal('prefetched'), ok: z.boolean() }),
]);

export function parseEvent(text: string) {
  try {
    const event = eventSchema.safeParse(JSON.parse(text));
    return event.success ? event.data : null;
  } catch {
    return null;
  }
}

export const commandScript = (command: PlayerCommand) => `window.gym && window.gym(${JSON.stringify(command)}); true;`;

export function playerUrl(server: string, query: Record<string, string>) {
  const text = Object.entries(query).map(([key, value]) => `${key}=${encodeURIComponent(value.replace('#', ''))}`);
  return `${server}/player/index.html?${text.join('&')}`;
}
