import type { NestExpressApplication } from '@nestjs/platform-express';
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { FakeGemini } from '../src/gemini/fake-gemini.js';
import { keyWorks } from '../src/gemini/real-gemini.js';
import type { Geminis } from '../src/http/api.controller.js';

const code = 'ABCD2345';
const key = 'test-key-that-is-not-real';
const geminis: Geminis = { real: null, fake: new FakeGemini(0) };
const check = vi.fn<(key: string) => Promise<boolean>>();
const use = vi.fn(() => new FakeGemini(0));
let apps: NestExpressApplication[] = [];
let on = '';
let off = '';

beforeAll(async () => {
  const base = { code, geminis, labels: ['dumbbell'], names: {}, exercises: [], stations: [], player: null, threeD: null };
  apps = await Promise.all([createApp({ ...base, keyPage: { check, use } }), createApp(base)]);
  for (const app of apps) await app.listen(0, '127.0.0.1');
  [on, off] = (await Promise.all(apps.map(app => app.getUrl()))) as [string, string];
});
afterAll(() => Promise.all(apps.map(app => app.close())));
beforeEach(() => {
  geminis.real = null;
  vi.clearAllMocks();
  check.mockResolvedValue(true);
});

const https = { 'x-forwarded-proto': 'https' };
const save = async (base: string, body: unknown, headers: Record<string, string> = {}) => {
  const response = await fetch(`${base}/api/key`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-access-code': code, ...https, ...headers },
    body: JSON.stringify(body),
  });
  return { status: response.status, text: await response.text() };
};

it('is not there unless it is turned on', async () => {
  expect((await fetch(`${off}/key`, { headers: https })).status).toBe(404);
  expect((await save(off, { key })).status).toBe(404);
});

it('takes a key that works, and never sends it back', async () => {
  expect(await save(on, { key: ` ${key} ` })).toEqual({ status: 200, text: '{"ok":true}' });
  expect(use).toHaveBeenCalledWith(key);
  expect(geminis.real).not.toBeNull();
  expect(await (await fetch(`${on}/key`, { headers: https })).text()).not.toContain(key);
});

it('needs the access code', async () => {
  expect((await save(on, { key }, { 'x-access-code': 'WRONG123' })).status).toBe(401);
  expect(check).not.toHaveBeenCalled();
});

it('only works over https', async () => {
  expect((await fetch(`${on}/key`)).status).toBe(400);
  expect((await save(on, { key }, { 'x-forwarded-proto': 'http' })).status).toBe(400);
  expect(check).not.toHaveBeenCalled();
});

it('keeps the old key when the new one is wrong or cannot be checked', async () => {
  const old = (geminis.real = new FakeGemini(0));
  check.mockResolvedValueOnce(false);
  expect(await save(on, { key })).toEqual({ status: 200, text: '{"ok":false}' });
  check.mockRejectedValueOnce(new Error(key));
  expect(await save(on, { key })).toEqual({ status: 502, text: '{"error":"gemini"}' });
  expect(await save(on, { key: 'two\nlines, not a key at all' })).toEqual({ status: 200, text: '{"ok":false}' });
  expect(geminis.real).toBe(old);
});

it('asks Google with the key in a header, not in the address', async () => {
  const google = vi.fn<typeof fetch>(async () => new Response('{}', { status: 400 }));
  expect(await keyWorks(key, google)).toBe(false);
  const [address, options] = google.mock.calls[0]!;
  expect(String(address)).not.toContain(key);
  expect(new Headers(options?.headers).get('x-goog-api-key')).toBe(key);
  await expect(keyWorks(key, async () => new Response('', { status: 503 }))).rejects.toThrow();
});
