import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { beforeAll, describe, expect, it } from 'vitest';
import { DetectionService } from '../src/detection/detection.service.js';
import { BadPhoto, cleanPhoto } from '../src/detection/photo.js';
import { readAlso, readQuestions, readStations } from '../src/exercises.js';
import { GeminiError, type Decision, type Gemini, type SecondLook } from '../src/gemini/gemini.js';
import { RealGemini } from '../src/gemini/real-gemini.js';
import { root } from '../src/paths.js';

const { labels, questions } = readQuestions();
let photo: Buffer;
beforeAll(async () => {
  photo = await sharp({ create: { width: 1600, height: 1200, channels: 3, background: 'teal' } })
    .withExif({ IFD0: { Make: 'SecretCam' }, IFD3: { GPSLatitude: '17/1 23/1 0/1', GPSLatitudeRef: 'N' } })
    .jpeg()
    .toBuffer();
});

const stub = (first: Decision | Error, second: SecondLook | Error = new Error('not expected')) => {
  const calls = { decide: 0, lookAgain: 0 };
  const give = <T>(value: T | Error) => (value instanceof Error ? Promise.reject(value) : Promise.resolve(value));
  const gemini: Gemini = {
    decide: () => {
      calls.decide++;
      return give(first);
    },
    lookAgain: () => {
      calls.lookAgain++;
      return give(second);
    },
    stations: () => Promise.resolve({ chest_press: 0.97, lat_pulldown: 0.4, leg_curl: 0.39 }),
    readNote: () => Promise.reject(new Error('not expected')),
  };
  return { gemini, calls };
};
const service = () => new DetectionService(labels);

describe('which answer is accepted', () => {
  it('has 69 machines without "other", all 41 of the first list among them', () => {
    const v3 = JSON.parse(readFileSync(join(root, 'data', 'source', 'gym-prompt-v3-short.json'), 'utf8'));
    expect(labels).toHaveLength(69);
    // Some descriptions were reworded after tests with real photos. The question itself was not.
    expect(questions.machine.instructions).toBe(v3.machine.instructions);
    expect(Object.keys(questions.machine.criteria)).toEqual(expect.arrayContaining(Object.keys(v3.machine.criteria)));
    expect(Object.keys(questions.machine.criteria).at(-1)).toBe('other');
  });

  it('takes the first answer from 0.50 on, without asking anybody', async () => {
    const { gemini, calls } = stub({ choice: 'treadmill', probabilities: { treadmill: 0.5, elliptical: 0.3, other: 0.2 } });
    expect(await service().identify(photo, gemini)).toEqual({
      status: 'sure',
      machine: 'treadmill',
      scores: { treadmill: 0.5, elliptical: 0.3, other: 0.2 },
    });
    expect(calls.lookAgain).toBe(0);
  });

  const torn = { choice: 'treadmill', probabilities: { treadmill: 0.45, elliptical: 0.2, bench: 0.1 } };
  it.each([
    ['the same machine', 'treadmill'],
    ['one that the first model thought possible', 'elliptical'],
  ])('below 0.50, takes the second answer for %s', async (_, machine) => {
    const { gemini, calls } = stub(torn, { machine, guesses: [] });
    expect(await service().identify(photo, gemini)).toMatchObject({ status: 'sure', machine });
    expect(calls.lookAgain).toBe(1);
  });

  it('asks the person only when the two do not agree', async () => {
    const { gemini } = stub(torn, { machine: 'stepmill', guesses: [] });
    expect(await service().identify(photo, gemini)).toMatchObject({
      status: 'unsure',
      guesses: ['treadmill', 'elliptical', 'stepmill'],
    });
  });

  it('looks again for "other", however sure it is', async () => {
    const { gemini, calls } = stub(
      { choice: 'other', probabilities: { other: 0.99, bench: 0.01 } },
      { machine: 'not_sure', guesses: ['stepmill', 'made_up', 'stepmill'] },
    );
    expect(await service().identify(photo, gemini)).toMatchObject({ status: 'unsure', guesses: ['stepmill', 'bench'] });
    expect(calls.lookAgain).toBe(1);
  });

  it('asks when "other" comes first, even if the second model names a possible machine', async () => {
    const { gemini } = stub(
      { choice: 'other', probabilities: { other: 0.39, functional_trainer: 0.24, multi_gym: 0.11 } },
      { machine: 'functional_trainer', guesses: [] },
    );
    expect(await service().identify(photo, gemini)).toMatchObject({
      status: 'unsure',
      guesses: ['functional_trainer', 'multi_gym'],
    });
  });

  it('adds what else is in the photo, but only what fits the machine and is clear', async () => {
    const pairs = [
      { with: ['dumbbell'], add: 'kettlebell', seen: '' },
      { with: ['dumbbell'], add: 'barbell', seen: '' },
      { with: ['squat_rack'], add: 'pull_up_bar', seen: '' },
    ];
    const { gemini } = stub({ choice: 'dumbbell', probabilities: { dumbbell: 0.9 }, also: [0.6, 0.59, 1] });
    expect(await new DetectionService(labels, [], pairs).identify(photo, gemini)).toEqual({
      status: 'sure',
      machine: 'dumbbell',
      also: ['kettlebell'],
      scores: { dumbbell: 0.9, '+kettlebell': 0.6, '+barbell': 0.59 },
    });
    for (const { with: seen, add } of readAlso()) expect(labels).toEqual(expect.arrayContaining([...seen, add]));
  });

  it('gives the top three when still not sure', async () => {
    const { gemini } = stub(
      { choice: 'barbell', probabilities: { barbell: 0.4, bench: 0.3, other: 0.2, dumbbell: 0.1 } },
      { machine: 'not_sure', guesses: [] },
    );
    expect(await service().identify(photo, gemini)).toMatchObject({
      status: 'unsure',
      guesses: ['barbell', 'bench', 'dumbbell'],
    });
  });

  it('ticks the stations of a multi-gym from 0.40 on', async () => {
    const { gemini } = stub(torn);
    const found = await new DetectionService(labels, readStations()).stations(photo, gemini);
    expect(found.stations).toEqual(['chest_press', 'lat_pulldown']);
  });

  it('never returns a machine that is not in the list', async () => {
    const { gemini } = stub({ choice: 'flux', probabilities: { flux: 1 } }, { machine: 'flux', guesses: ['flux'] });
    expect(await service().identify(photo, gemini)).toMatchObject({ status: 'unsure', guesses: [] });
  });

  it('still gives guesses when the second model is down', async () => {
    const { gemini } = stub({ choice: 'bench', probabilities: { bench: 0.4 } }, new GeminiError(503));
    expect(await service().identify(photo, gemini)).toMatchObject({ status: 'unsure', guesses: ['bench'] });
  });
});

describe('several photos', () => {
  it('works on four at once, and one failed photo does not stop the others', async () => {
    let now = 0;
    let most = 0;
    let n = 0;
    let four = () => {};
    const fourAreHere = new Promise<void>(resolve => (four = resolve));
    const gemini: Gemini = {
      ...stub(new Error()).gemini,
      async decide() {
        const mine = n++;
        most = Math.max(most, ++now);
        // The first ones wait for each other, however slow this PC is. Then a fifth would have time to show up.
        if (now === 4) four();
        await fourAreHere;
        await new Promise(r => setTimeout(r, 50));
        now--;
        if (mine === 2) throw new GeminiError(500);
        return { choice: 'bench', probabilities: { bench: 1 } };
      },
    };
    const one = service();
    const results = await Promise.allSettled(Array.from({ length: 8 }, () => one.identify(photo, gemini)));
    expect(most).toBe(4);
    expect(results.filter(r => r.status === 'rejected')).toHaveLength(1);
  });
});

describe('photos', () => {
  it('shrinks to 1024 px and removes all metadata', async () => {
    expect((await sharp(photo).metadata()).exif).toBeDefined();
    const clean = await cleanPhoto(photo);
    const meta = await sharp(clean).metadata();
    expect([meta.format, meta.width, meta.height]).toEqual(['jpeg', 1024, 768]);
    expect(meta.exif ?? meta.xmp ?? meta.iptc).toBeUndefined();
    expect(clean.includes('SecretCam')).toBe(false);
  });

  it('refuses what is not a photo', async () => {
    await expect(cleanPhoto(Buffer.from('hello'))).rejects.toBeInstanceOf(BadPhoto);
    await expect(
      cleanPhoto(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>')),
    ).rejects.toBeInstanceOf(BadPhoto);
    await expect(cleanPhoto(Buffer.alloc(9 * 1024 * 1024))).rejects.toBeInstanceOf(BadPhoto);
  });
});

describe('requests to Gemini', () => {
  const good = { answers: { machine: { type: 'choice', choice: 'bench', probabilities: { bench: 1 }, confidence: 1 } } };
  const client = (...answers: [number, unknown][]) => {
    const sent: { url: string; init: RequestInit }[] = [];
    const fake = (async (url: string, init: RequestInit) => {
      sent.push({ url, init });
      const [status, body] = answers[sent.length - 1]!;
      return new Response(JSON.stringify(body), { status });
    }) as unknown as typeof fetch;
    return { sent, gemini: new RealGemini({ key: 'test-key', questions, labels, fetch: fake, pause: 1 }) };
  };

  it('sends the documented request', async () => {
    const { gemini, sent } = client([200, good]);
    expect(await gemini.decide(Buffer.from('x'))).toEqual({ choice: 'bench', probabilities: { bench: 1 } });
    expect(sent[0]!.url).toBe('https://generativelanguage.googleapis.com/v1beta/decisions');
    expect((sent[0]!.init.headers as Record<string, string>)['x-goog-api-key']).toBe('test-key');
    expect(JSON.parse(sent[0]!.init.body as string)).toEqual({
      model: 'gemini-decision-2',
      input: [{ type: 'image', data: 'eA==', mime_type: 'image/jpeg' }],
      questions,
    });
  });

  it('asks for more machines in the same request, and lives without an answer to that', async () => {
    const sent: string[] = [];
    const answers = { ...good.answers, also_0: { type: 'noul', noul: 0.8 } };
    const fake = (async (_: string, init: RequestInit) => {
      sent.push(init.body as string);
      return new Response(JSON.stringify({ answers }));
    }) as unknown as typeof fetch;
    const also = readAlso().slice(0, 2);
    const gemini = new RealGemini({ key: 'test-key', questions, labels, also, fetch: fake });
    expect(await gemini.decide(Buffer.from('x'))).toMatchObject({ choice: 'bench', also: [0.8, 0] });
    expect(sent).toHaveLength(1);
    expect(Object.keys(JSON.parse(sent[0]!).questions)).toEqual(['machine', 'also_0', 'also_1']);
  });

  it('asks one yes or no question for each station, with the photo only once', async () => {
    const stations = readStations().slice(0, 2);
    const answers = { chest_press: { type: 'noul', noul: 0.97 }, chest_fly: { type: 'noul', noul: 0.1 } };
    const { gemini, sent } = client([200, { answers }], [200, { answers: {} }]);
    expect(await gemini.stations(photo, stations)).toEqual({ chest_press: 0.97, chest_fly: 0.1 });
    const body = JSON.parse(sent[0]!.init.body as string);
    expect(body.input).toHaveLength(1);
    expect(Object.keys(body.questions)).toEqual(['chest_press', 'chest_fly']);
    expect(body.questions.chest_press).toMatchObject({ type: 'noul', criteria: { true_description: stations[0]!.seen } });
    await expect(gemini.stations(photo, stations)).rejects.toThrow('unreadable');
  });

  it('sends the note and the machines, and allows only fixed words back', async () => {
    const text = JSON.stringify({ pain: ['knee'] });
    const { gemini, sent } = client([200, { steps: [{ type: 'model_output', content: [{ type: 'text', text }] }] }]);
    expect(await gemini.readNote('knee "hurts"', { bench: 'Bench' })).toEqual({ pain: ['knee'] });
    const body = JSON.parse(sent[0]!.init.body as string);
    expect(body).toMatchObject({ model: 'gemini-3.5-flash-lite', store: false });
    expect(body.input[0].text).toContain('Note: "knee \\"hurts\\""');
    expect(body.response_format.schema.properties.machines_wanted.items.enum).toEqual(['bench']);
  });

  it.each([429, 500, 503])('tries once more after %i', async status => {
    const { gemini, sent } = client([status, {}], [200, good]);
    expect((await gemini.decide(photo)).choice).toBe('bench');
    expect(sent).toHaveLength(2);
  });

  it('gives up after the second failure, and at once after 400', async () => {
    const twice = client([503, {}], [503, {}], [200, good]);
    await expect(twice.gemini.decide(photo)).rejects.toThrow('Gemini: 503');
    expect(twice.sent).toHaveLength(2);
    const once = client([400, {}], [200, good]);
    await expect(once.gemini.decide(photo)).rejects.toThrow('Gemini: 400');
    expect(once.sent).toHaveLength(1);
  });

  it('stops waiting when the time is up, and logs only the model, the result and the time', async () => {
    const slow = ((_: string, { signal }: RequestInit) =>
      new Promise((_resolve, reject) => {
        signal!.addEventListener('abort', () => reject(signal!.reason));
      })) as unknown as typeof fetch;
    const lines: string[] = [];
    const options = { key: 'test-key', questions, labels, limits: { lookAgain: 30 }, log: (line: string) => lines.push(line) };
    await expect(new RealGemini({ ...options, fetch: slow }).lookAgain(photo)).rejects.toThrow('Gemini: timeout');
    expect(lines).toEqual([expect.stringMatching(/^Gemini interactions \(gemini-3.5-flash-lite\): failed, timeout, 0\.\d s$/)]);
  });

  it('limits the second look to the labels plus not_sure, and reads the steps', async () => {
    const text = JSON.stringify({ machine: 'not_sure', guesses: ['bench'] });
    const { gemini, sent } = client([
      200,
      { steps: [{ type: 'thought' }, { type: 'model_output', content: [{ type: 'text', text }] }] },
    ]);
    expect(await gemini.lookAgain(photo)).toEqual({ machine: 'not_sure', guesses: ['bench'] });
    const body = JSON.parse(sent[0]!.init.body as string);
    expect(body.model).toBe('gemini-3.5-flash-lite');
    expect(body.store).toBe(false);
    expect(body.generation_config).toEqual({ thinking_level: 'minimal' });
    expect(body.input[1].text).toContain('\nstepmill: Moving steps, like');
    expect(body.response_format.schema.properties.machine.enum).toEqual([...labels, 'not_sure']);
  });
});
