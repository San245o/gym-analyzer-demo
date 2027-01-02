import { existsSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { join } from 'node:path';
import { createApp } from './app.js';
import { readAlso, readExercises, readQuestions, readStations } from './exercises.js';
import { FakeGemini } from './gemini/fake-gemini.js';
import { keyWorks, RealGemini } from './gemini/real-gemini.js';
import { newAccessCode } from './http/access.guard.js';
import { playerFolder, threeDFolder } from './paths.js';

/** Addresses in the home network, Wi-Fi first. Virtual adapters are left out. */
function addresses() {
  return Object.entries(networkInterfaces())
    .filter(([name]) => !/vethernet|wsl|vmware|virtualbox|docker|hyper-v|loopback|tailscale|vpn/i.test(name))
    .sort(([a], [b]) => Number(/wi-?fi|wlan|wireless/i.test(b)) - Number(/wi-?fi|wlan|wireless/i.test(a)))
    .flatMap(([, list]) => list ?? [])
    .filter(one => one.family === 'IPv4' && !one.internal && !one.address.startsWith('169.254.'))
    .map(one => one.address);
}

const port = Number(process.env.PORT) || 4000;
const key = process.env.GEMINI_API_KEY?.trim();
const code = newAccessCode();
const { questions, labels, names } = readQuestions();
const also = readAlso();
const threeD = threeDFolder();
const player = existsSync(join(playerFolder, 'index.html')) ? playerFolder : null;

const withKey = (given: string) => new RealGemini({ key: given, questions, labels, also, log: line => console.log(`  ${line}`) });
const keyPage = process.env.KEY_PAGE === '1';

const app = await createApp({
  code,
  labels,
  names,
  exercises: readExercises(),
  stations: readStations(),
  also,
  geminis: {
    real: key ? withKey(key) : null,
    fake: new FakeGemini(),
  },
  ...(keyPage ? { keyPage: { check: keyWorks, use: withKey } } : {}),
  player,
  threeD,
});
await app.listen(port, '0.0.0.0');

const [first = 'no network found', ...others] = addresses();
console.log(`
  Gym Analyzer Demo server

  Server address   http://${first}:${port}${others.length ? `   (or ${others.join(', ')})` : ''}
  Access code      ${code}
  Gemini           ${key ? 'key found' : 'no key: only demo mode works'}${keyPage ? '\n  Key page         on, at /key of the https address' : ''}
  3D files         ${threeD ? 'found' : 'NOT FOUND: text only (see README)'}
  3D page          ${player ? 'ready' : 'NOT BUILT: run  yarn player:build'}

  Type the address and the code into Settings in the app. The code changes at every start.
`);
