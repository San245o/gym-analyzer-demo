import { Body, Controller, Get, Header, Headers, HttpCode, Inject, Post, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import type { Gemini } from '../gemini/gemini.js';
import { AccessGuard } from './access.guard.js';
import { GEMINIS, type Geminis } from './api.controller.js';
import { Fail } from './fail.js';

export const KEY_SETUP = 'KEY_SETUP';

export interface KeySetup {
  /** Asks Google whether the key works. Throws when Google cannot be reached. */
  check: (key: string) => Promise<boolean>;
  use: (key: string) => Gemini;
}

const sent = z.object({
  key: z
    .string()
    .trim()
    .regex(/^[\w.-]{20,200}$/),
});

/**
 * A page to type the Gemini key from a phone, for when nobody is at the PC. Only there when the
 * server starts with KEY_PAGE=1. The key stays in memory: it is never saved, logged or sent back.
 */
@Controller()
export class KeyController {
  constructor(
    @Inject(GEMINIS) private readonly geminis: Geminis,
    @Inject(KEY_SETUP) private readonly setup: KeySetup,
  ) {}

  @Get('key')
  @Header('content-type', 'text/html; charset=utf-8')
  @Header('cache-control', 'no-store')
  @Header('referrer-policy', 'no-referrer')
  @Header(
    'content-security-policy',
    "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; form-action 'none'; frame-ancestors 'none'",
  )
  page(@Headers('x-forwarded-proto') scheme?: string) {
    onlyHttps(scheme);
    return PAGE;
  }

  @Post('api/key')
  @HttpCode(200)
  @UseGuards(AccessGuard)
  async save(@Body() body: unknown, @Headers('x-forwarded-proto') scheme?: string) {
    onlyHttps(scheme);
    const order = sent.safeParse(body);
    if (!order.success) return { ok: false };
    const { key } = order.data;
    const works = await this.setup.check(key).catch(() => {
      throw new Fail('gemini');
    });
    if (works) this.geminis.real = this.setup.use(key);
    return { ok: works };
  }
}

/** The tunnel adds this header. On plain Wi-Fi the key would travel unprotected. */
function onlyHttps(scheme?: string) {
  if (scheme !== 'https') throw new Fail('bad_request');
}

// The fields have no name and no form, so the key can never end up in the address.
const PAGE = `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Gym Analyzer key</title>
<style>
  body { font: 17px/1.5 system-ui, sans-serif; max-width: 26rem; margin: 2rem auto; padding: 0 1rem; color: #111; background: #fff }
  label { display: block; margin-top: 1rem }
  input, button { box-sizing: border-box; width: 100%; font: inherit; padding: .75rem; border-radius: .5rem; border: 1px solid #888 }
  button { margin-top: 1.25rem; background: #111; color: #fff; border: 0 }
  button:disabled { opacity: .5 }
</style>
<h1>Gemini key</h1>
<p>The server keeps the key only until it stops.</p>
<label>Access code <input id="code" autocomplete="off" autocapitalize="characters"></label>
<label>Gemini key <input id="key" type="password" autocomplete="off"></label>
<button id="save" type="button">Use this key</button>
<p id="result" role="status"></p>
<script>
  const at = id => document.getElementById(id);
  at('save').onclick = async () => {
    at('save').disabled = true;
    at('result').textContent = 'Checking…';
    let text = 'The server did not answer. Try again.';
    try {
      const response = await fetch('/api/key', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-access-code': at('code').value.trim() },
        body: JSON.stringify({ key: at('key').value.trim() }),
      });
      const answer = await response.json();
      if (answer.ok) {
        at('key').value = '';
        text = 'Done. Turn off demo mode in the app.';
      } else if (answer.error === 'wrong_code') text = 'The access code is wrong.';
      else if (answer.error === 'gemini') text = 'Google did not answer. Try again.';
      else if (answer.ok === false) text = 'Google does not accept this key.';
    } catch {}
    at('result').textContent = text;
    at('save').disabled = false;
  };
</script>
</html>`;
