import { readFileSync } from 'node:fs';

export function readRows(path) {
  const lines = readFileSync(path, 'utf8')
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .filter(line => line.trim());
  const cells = line =>
    [...line.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g)].map(m => (m[1] ?? m[2] ?? '').replace(/""/g, '"').trim());
  const head = cells(lines[0]);
  return lines.slice(1).map(line => Object.fromEntries(cells(line).map((cell, i) => [head[i], cell])));
}
