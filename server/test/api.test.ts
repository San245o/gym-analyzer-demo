import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { NestExpressApplication } from '@nestjs/platform-express';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { readExercises, readQuestions, readStations } from '../src/exercises.js';
import { FakeGemini } from '../src/gemini/fake-gemini.js';
import { GeminiError, type Gemini } from '../src/gemini/gemini.js';
import { newAccessCode } from '../src/http/access.guard.js';

const code = newAccessCode();
const broken: Gemini = {
  decide: () => Promise.reject(new GeminiError(503)),
  stations: () => Promise.reject(new GeminiError(503)),
  lookAgain: () => Promise.reject(new GeminiError(503)),
  readNote: () => Promise.reject(new GeminiError(503)),
};
let apps: NestExpressApplication[] = [];
let withKey = '';
let withoutKey = '';
let photo: Buffer;

beforeAll(async () => {
  const folder = mkdtempSync(join(tmpdir(), 'gym-'));
  mkdirSync(join(folder, 'clips'));
  writeFileSync(join(folder, 'clips', 'a.bin'), 'clip');
  writeFileSync(join(folder, 'secret.txt'), 'secret');
  photo = await sharp({ create: { width: 40, height: 30, channels: 3, background: 'red' } })
    .jpeg()
    .toBuffer();
  const base = {
    code,
    labels: readQuestions().labels,
    names: readQuestions().names,
    exercises: readExercises(),
    stations: readStations(),
    player: null,
    threeD: folder,
  };
  const fake = new FakeGemini(0);
  apps = await Promise.all([
    createApp({ ...base, geminis: { real: broken, fake } }),
    createApp({ ...base, geminis: { real: null, fake } }),
  ]);
  for (const app of apps) await app.listen(0, '127.0.0.1');
  [withKey, withoutKey] = (await Promise.all(apps.map(app => app.getUrl()))) as [string, string];
});
afterAll(() => Promise.all(apps.map(app => app.close())));

const send = async (base: string, path: string, body?: unknown, headers: Record<string, string> = {}) => {
  const form = body instanceof FormData;
  const response = await fetch(`${base}${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'x-access-code': code, ...(form ? {} : { 'content-type': 'application/json' }), ...headers },
    body: body === undefined ? undefined : form ? body : JSON.stringify(body),
  });
  return { status: response.status, body: (await response.json().catch(() => null)) as any };
};
const upload = (bytes: Buffer) => {
  const form = new FormData();
  form.append('photo', new Blob([new Uint8Array(bytes)], { type: 'image/jpeg' }), 'photo.jpg');
  return form;
};
const order = { machines: ['dumbbell'], answers: { level: 'beginner', goal: 'lose_fat', focus: [], minutes: 30, injuries: [] } };
const demo = { 'x-demo': '1' };

it('tells the app every machine and its name', async () => {
  const { status, body } = await send(withoutKey, '/api/machines');
  expect(status).toBe(200);
  expect(Object.keys(body.machines).sort()).toEqual([...readQuestions().labels].sort());
  expect(body.machines.multi_gym).toBe('Multi-Gym');
  expect(body.stations[0]).toEqual({ id: 'chest_press', name: 'Chest press', usual: true });
});

describe('access code', () => {
  it.each(['/api/status', '/api/machines', '/api/detect', '/api/stations', '/api/workout', '/api/first-guess'])(
    'is needed for %s',
    async path => {
      const body = ['/api/status', '/api/machines'].includes(path)
        ? undefined
        : path === '/api/detect' || path === '/api/stations'
        ? upload(photo)
        : order;
      for (const wrong of ['', 'WRONG123']) {
        expect(await send(withKey, path, body, { 'x-access-code': wrong, ...demo })).toEqual({
          status: 401,
          body: { error: 'wrong_code' },
        });
      }
    },
  );

  it('is new each time and easy to type', () => {
    expect(newAccessCode()).toMatch(/^[A-HJKMNP-Z2-9]{8}$/);
    expect(newAccessCode()).not.toBe(newAccessCode());
  });
});

describe('demo mode', () => {
  it('works without a key', async () => {
    expect((await send(withoutKey, '/api/status')).body).toEqual({ ok: true, hasKey: false });
    expect((await send(withoutKey, '/api/detect', upload(photo), demo)).body.status).toMatch(/sure/);
    expect((await send(withoutKey, '/api/workout', order, demo)).body).toMatchObject({ status: 'ok' });
  });

  it('is never used silently', async () => {
    expect(await send(withoutKey, '/api/detect', upload(photo))).toEqual({ status: 409, body: { error: 'no_key' } });
    expect(await send(withoutKey, '/api/stations', upload(photo))).toEqual({ status: 409, body: { error: 'no_key' } });
  });

  it('is not needed for a workout, which takes no Gemini', async () => {
    expect((await send(withoutKey, '/api/workout', order)).body).toMatchObject({ status: 'ok' });
  });
});

it('finds the stations of a multi-gym, and makes a workout for only those', async () => {
  const found = await send(withoutKey, '/api/stations', upload(photo), demo);
  expect(found.body.stations).toEqual(['chest_press', 'lat_pulldown', 'leg_extension']);
  const gym = { ...order, machines: ['multi_gym'], stations: ['leg_extension'] };
  const { body } = await send(withoutKey, '/api/workout', gym, demo);
  const onIt = body.exercises.filter((e: { machine: string }) => e.machine === 'multi_gym');
  expect(onIt.map((e: { id: string }) => e.id)).toEqual(['machine-leg-extension']);
  expect((await send(withoutKey, '/api/workout', { ...gym, stations: ['sauna'] }, demo)).status).toBe(400);
});

describe('when something goes wrong', () => {
  it('reports a failed photo without details', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await send(withKey, '/api/detect', upload(photo))).toEqual({ status: 502, body: { error: 'gemini' } });
    expect(log.mock.calls).toEqual([['Detection failed: Gemini: 503']]);
    log.mockRestore();
  });

  it('still makes a workout when Gemini cannot read the note, and takes no endless one', async () => {
    const noted = (note: string) => ({ ...order, answers: { ...order.answers, note } });
    expect((await send(withKey, '/api/workout', noted('More back'))).body).toMatchObject({ status: 'ok', note: { read: false } });
    expect((await send(withKey, '/api/workout', noted('  '))).body.note).toBeUndefined();
    expect((await send(withKey, '/api/workout', noted('a'.repeat(301)))).status).toBe(400);
  });

  it('refuses bad files and bad requests', async () => {
    expect(await send(withKey, '/api/detect', upload(Buffer.from('text')))).toEqual({
      status: 422,
      body: { error: 'bad_photo' },
    });
    expect((await send(withKey, '/api/detect', upload(Buffer.alloc(9 * 1024 * 1024)))).status).toBe(413);
    expect(await send(withKey, '/api/workout', { ...order, machines: ['flux'] })).toEqual({
      status: 400,
      body: { error: 'bad_request' },
    });
    expect((await send(withKey, '/api/workout', { ...order, answers: { ...order.answers, minutes: 500 } })).status).toBe(400);
  });
});

it('serves the 3D files with caching, and nothing else from that folder', async () => {
  const clip = await fetch(`${withKey}/3d/clips/a.bin`);
  expect([clip.status, clip.headers.get('cache-control')]).toEqual([200, 'public, max-age=86400']);
  for (const path of ['/3d/secret.txt', '/3d/clips/../secret.txt', '/3d/clips/%2e%2e/secret.txt', '/3d/clips/..%5csecret.txt']) {
    expect((await fetch(`${withKey}${path}`)).status).toBeGreaterThanOrEqual(400);
  }
});
