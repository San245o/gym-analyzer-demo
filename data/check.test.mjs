import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { findProblems } from './check.mjs';
import { readRows } from './csv.mjs';
import { files, libraryFolder } from './paths.mjs';
import { bodyParts } from './rules.mjs';

const json = path => JSON.parse(readFileSync(path, 'utf8'));
const good = () => ({
  labels: Object.keys(json(files.labels).machine.criteria),
  names: json(files.names),
  rows: readRows(files.csv),
  exercises: json(files.out),
  library: libraryFolder(),
});

test('the real data has no problems', () => assert.deepEqual(findProblems(good()), []));

test('an unknown machine label fails', () => {
  const data = good();
  data.exercises[0].machines = ['flux_machine'];
  assert.ok(findProblems(data).includes('unknown machine label: flux_machine'));
});

test('a machine without a name fails', () => {
  const data = good();
  delete data.names.treadmill;
  assert.deepEqual(findProblems(data), ['machine without a name: treadmill']);
});

test('a missing animation file fails', () => {
  const data = good();
  data.exercises[0].id = 'no-such-clip';
  assert.ok(findProblems(data).includes('missing animation: clips/no-such-clip-male.bin'));
});

test('a machine without exercises fails', () => {
  const data = good();
  for (const e of data.exercises) e.machines = e.machines.filter(m => m !== 'stepmill');
  const problems = findProblems(data);
  assert.ok(problems.includes('machine without exercises: stepmill'));
});

test('notes of own exercises become body parts of the app', () => {
  assert.deepEqual(bodyParts(['back of the thigh', 'front of the shoulder']), ['knee', 'shoulder', 'hip']);
  assert.deepEqual(bodyParts(['spine', 'balance (risk of falling)']), ['lower_back', 'ankle']);
});
