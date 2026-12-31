/**
 * Puts a plain sports top on the female body:
 *   src/female.jpg      our own copy of its picture, with the top painted on
 *   src/female-top.bin  how far each point below the top moves, so the cloth is smooth
 * The TalkToFit folder is only read. Run again only if the library changes its female body:
 *   node player/tools/make-top.mjs
 */
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { libraryFolder } from '../../data/paths.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const { build } = createRequire(join(here, '../node_modules/vite/package.json'))('esbuild');
const sharp = createRequire(join(here, '../../server/package.json'))('sharp');
const data = join(libraryFolder(), 'data');

const code = join(mkdtempSync(join(tmpdir(), 'top-')), 'skin.mjs');
await build({
  stdin: {
    contents: "export { Skin } from './skin'; export { Asset, readClip } from './asset'",
    resolveDir: join(here, '../src/talktofit'),
  },
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile: code,
  logLevel: 'error',
});
const { Skin, Asset, readClip } = await import(pathToFileURL(code).href);
const bytes = path => {
  const b = readFileSync(join(data, path));
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
};
const clip = readClip(bytes('clips/bodyweight-squat-female.bin'));
const name = clip.header.rig;
const rig = new Asset(JSON.parse(readFileSync(join(data, `rigs/${name}.json`), 'utf8')), bytes(`rigs/${name}.bin`));
const skin = new Skin(clip, rig);
const uv = rig.array('uv', Uint16Array);

// How much each point belongs to an arm, from 0 to 1.
const arm = new Float32Array(skin.spans.length);
for (let i = 0, c = 0; i < arm.length; i++) {
  for (let j = 0; j < skin.spans[i]; j++, c++) {
    if (/^(upper|fore|grip)/.test(skin.joints[skin.bones[c]].name)) arm[i] += skin.bind[4 * c + 3];
  }
}

const { indices, weld, rest, triangles } = skin;
const count = arm.length;
const near = Array.from(arm, () => new Set());
const area3 = new Float64Array(count);
for (let t = 0; t < triangles.length; t += 3) {
  const [a, b, c] = triangles.subarray(t, t + 3);
  const e = (p, q, k) => rest[3 * q + k] - rest[3 * p + k];
  const [ux, uy, uz, vx, vy, vz] = [e(a, b, 0), e(a, b, 1), e(a, b, 2), e(a, c, 0), e(a, c, 1), e(a, c, 2)];
  const size = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 6;
  for (const [p, q] of [
    [a, b],
    [b, c],
    [c, a],
  ]) {
    near[p].add(q);
    near[q].add(p);
    area3[p] += size;
  }
}
/** Averages a value with its neighbours on the mesh, several times. */
function even(values, rounds) {
  let now = Float64Array.from(values);
  for (let round = 0; round < rounds; round++) {
    now = now.map((value, v) => {
      let sum = value;
      for (const n of near[v]) sum += now[n];
      return sum / (near[v].size + 1);
    });
  }
  return now;
}
const armShare = even(arm, 12);

// The torso as a smooth tube: for each height and direction, the average distance from its middle.
const torso = [];
for (let v = 0; v < count; v++) if (arm[v] < 0.5 && rest[3 * v + 1] > 1.0 && rest[3 * v + 1] < 1.45) torso.push(v);
const middle = torso.reduce((sum, v) => sum + rest[3 * v + 2], 0) / torso.length;
const polar = v => ({
  y: rest[3 * v + 1],
  r: Math.hypot(rest[3 * v], rest[3 * v + 2] - middle),
  a: Math.atan2(rest[3 * v], rest[3 * v + 2] - middle),
});
const tube = torso.map(v => ({ v, ...polar(v), size: area3[v] }));
const [WIDE, HIGH] = [0.05, 0.04]; // Metres.
const smooth = Float64Array.from(rest);
for (const point of tube) {
  let sum = 0;
  let total = 0;
  for (const other of tube) {
    const dy = (other.y - point.y) / HIGH;
    if (Math.abs(dy) > 3) continue;
    let turn = Math.abs(other.a - point.a);
    if (turn > Math.PI) turn = 2 * Math.PI - turn;
    const da = (turn * 0.13) / WIDE;
    if (da > 3) continue;
    const w = other.size * Math.exp(-0.5 * (dy * dy + da * da));
    sum += w * other.r;
    total += w;
  }
  const r = sum / total;
  smooth[3 * point.v] = r * Math.sin(point.a);
  smooth[3 * point.v + 2] = middle + r * Math.cos(point.a);
}

/** Is this place on the resting body covered? Metres, y up. */
function covered(x, y, share) {
  if (y < 1.13 || y > 1.45 || share > 0.45) return false;
  // A plain crew neck.
  return y < 1.405 || Math.abs(x) > 0.06;
}

const picture = sharp(readFileSync(join(data, 'skins/female.jpg')));
const { data: pixels, info } = await picture.removeAlpha().raw().toBuffer({ resolveWithObject: true });
const { width, height, channels } = info;
const CLOTH = [38, 50, 58];
const GROW = 0.5;
const BLEED = 6; // Pixels around each painted patch, so that no seam shows.
const painted = new Uint8Array(width * height);
const body = new Uint8Array(width * height);
for (let t = 0; t < indices.length; t += 3) {
  const p = [0, 1, 2].map(k => {
    const drawn = indices[t + k];
    const v = weld[drawn];
    return {
      u: (uv[2 * drawn] / 65535) * width,
      v: (uv[2 * drawn + 1] / 65535) * height,
      x: smooth[3 * v],
      y: smooth[3 * v + 1],
      z: smooth[3 * v + 2],
      a: armShare[v],
    };
  });
  const area = (p[1].u - p[0].u) * (p[2].v - p[0].v) - (p[2].u - p[0].u) * (p[1].v - p[0].v);
  if (Math.abs(area) < 1e-6) continue;
  const edge = (a, b) => Math.hypot(b.u - a.u, b.v - a.v);
  const room = [edge(p[1], p[2]), edge(p[2], p[0]), edge(p[0], p[1])].map(e => (-GROW * e) / Math.abs(area));
  const span = key => [Math.floor(Math.min(...p.map(q => q[key])) - GROW), Math.ceil(Math.max(...p.map(q => q[key])) + GROW)];
  const [u0, u1] = span('u');
  const [v0, v1] = span('v');
  for (let v = Math.max(0, v0); v <= Math.min(height - 1, v1); v++) {
    for (let u = Math.max(0, u0); u <= Math.min(width - 1, u1); u++) {
      const [cu, cv] = [u + 0.5, v + 0.5];
      const w1 = ((cu - p[0].u) * (p[2].v - p[0].v) - (p[2].u - p[0].u) * (cv - p[0].v)) / area;
      const w2 = ((p[1].u - p[0].u) * (cv - p[0].v) - (cu - p[0].u) * (p[1].v - p[0].v)) / area;
      const w = [1 - w1 - w2, w1, w2];
      if (w.some((share, k) => share < room[k])) continue;
      body[v * width + u] = 1;
      const at = key => w[0] * p[0][key] + w[1] * p[1][key] + w[2] * p[2][key];
      if (covered(at('x'), at('y'), at('a'))) painted[v * width + u] = 1;
    }
  }
}
// Grow into the empty space between the patches, never onto other parts of the body.
for (let step = 0; step < BLEED; step++) {
  const before = painted.slice();
  for (let i = width; i < painted.length - width; i++) {
    if (!before[i] && !body[i] && (before[i - 1] || before[i + 1] || before[i - width] || before[i + width])) painted[i] = 1;
  }
}
for (let i = 0; i < painted.length; i++) if (painted[i]) for (let c = 0; c < 3; c++) pixels[i * channels + c] = CLOTH[c];
writeFileSync(
  join(here, '../src/female.jpg'),
  await sharp(pixels, { raw: { width, height, channels } }).jpeg({ quality: 88 }).toBuffer(),
);
console.log(`Top painted: ${painted.reduce((a, b) => a + b, 0)} pixels.`);

// Move the points onto the tube. The change fades out towards the edge of the cloth and on the shoulders.
const inside = Float64Array.from(arm, (_, v) => Number(covered(smooth[3 * v], smooth[3 * v + 1], armShare[v])));
const fade = even(inside, 6).map((share, v) => {
  const t =
    Math.max(0, Math.min(1, 2 * share - 1)) *
    Math.max(0, Math.min(1, (1.39 - rest[3 * v + 1]) / 0.05)) *
    Math.max(0, Math.min(1, (0.45 - arm[v]) / 0.15));
  return t * t * (3 - 2 * t);
});
let points = Float64Array.from(rest, (value, i) => value + fade[Math.floor(i / 3)] * (smooth[i] - value));
for (const c of [0, 1, 2]) {
  const flat = even(
    points.filter((_, i) => i % 3 === c),
    8,
  );
  points = points.map((value, i) => (i % 3 === c ? value + fade[Math.floor(i / 3)] * (flat[Math.floor(i / 3)] - value) : value));
}
// Every female rig has the same points, so one file fits all: x, y and z for each point.
for (const file of readdirSync(join(data, 'rigs')).filter(f => f.endsWith('-female.json'))) {
  const other = new Asset(
    JSON.parse(readFileSync(join(data, 'rigs', file), 'utf8')),
    bytes(`rigs/${file.replace('.json', '.bin')}`),
  );
  if (Buffer.compare(Buffer.from(other.array('weld', Uint16Array)), Buffer.from(weld)))
    throw new Error(`${file} has other points`);
}
const moves = Float32Array.from(points, (value, i) => value - rest[i]);
writeFileSync(join(here, '../src/female-top.bin'), Buffer.from(moves.buffer));
console.log(
  `Cloth smoothed: ${fade.filter(f => f > 0).length} points, at most ${(100 * Math.max(...moves.map(Math.abs))).toFixed(1)} cm.`,
);
