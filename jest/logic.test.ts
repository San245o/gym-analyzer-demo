import { readFileSync } from 'fs';
import { api } from '../src/core/api/api';
import { ApiError, toErrorKind } from '../src/core/api/errors';
import { detectionSchema, machinesSchema } from '../src/core/api/schemas';
import { machineName, searchMachines, setMachineNames, useMachineNames } from '../src/core/machines';
import { useSession, type Photo } from '../src/core/store/session';
import { cleanAddress } from '../src/core/store/settings';
import { darkColors, lightColors, typography } from '../src/core/theme/tokens';
import { detect } from '../src/viewmodels/detect';
import { doseParts } from '../src/viewmodels/format';
import { allSettled, machineRows, settledMachines } from '../src/viewmodels/machineRows';
import { commandScript, parseEvent, playerUrl } from '../src/viewmodels/player';
import { checkStations } from '../src/viewmodels/stations';
import { isSelected, questions, tap } from '../src/viewmodels/questions';

const photo = (id: string): Photo => ({ id, uri: `file:///${id}.jpg`, type: 'image/jpeg' });
const first = useSession.getState();
const known = useMachineNames.getState();
const shipped = known.names;
beforeEach(() => {
  useSession.setState(first, true);
  setMachineNames(known);
});

test('the app ships with the same 69 machines as the prompt', () => {
  const prompt = JSON.parse(readFileSync('data/source/gym-prompt-v4.json', 'utf8'));
  const labels = Object.keys(prompt.machine.criteria).filter(l => l !== 'other');
  expect(Object.keys(shipped).sort()).toEqual(labels.sort());
  expect(new Set(labels.map(machineName)).size).toBe(69);
});

test('search finds machines by any word', () => {
  expect(searchMachines('')).toHaveLength(69);
  expect(searchMachines('leg curl')).toEqual(
    expect.arrayContaining(['leg_curl_machine', 'seated_leg_curl_machine', 'lying_down_leg_curl_machine']),
  );
  expect(searchMachines('spaceship')).toEqual([]);
});

test.each([
  ['192.168.1.20', 'http://192.168.1.20:4000'],
  [' 192.168.1.20:5000/ ', 'http://192.168.1.20:5000'],
  ['HTTP://pc.local:4000/player', 'http://pc.local:4000'],
  ['', ''],
])('address %p becomes %p', (typed, clean) => expect(cleanAddress(typed)).toBe(clean));

describe('machine rows', () => {
  const photos = ['a', 'b', 'c'].map(photo);
  test('photos of the same machine become one row', () => {
    const rows = machineRows(
      photos,
      {
        a: { state: 'sure', machine: 'bench' },
        b: { state: 'chosen', machine: 'bench' },
        c: { state: 'sure', machine: 'barbell' },
      },
      ['barbell', 'treadmill'],
    );
    expect(rows.map(r => [r.key, r.photos.length])).toEqual([
      ['bench', 2],
      ['barbell', 1],
      ['treadmill', 0],
    ]);
    expect(settledMachines(rows)).toEqual(['bench', 'barbell', 'treadmill']);
    expect(allSettled(rows)).toBe(true);
  });
  test.each([[{ state: 'unsure', guesses: [] }], [{ state: 'failed', error: 'gemini' }], [{ state: 'waiting' }]] as const)(
    '%p blocks',
    result => {
      expect(allSettled(machineRows([photo('a')], { a: result as never }, ['bench']))).toBe(false);
    },
  );
  test('one photo can show more machines, but each is listed once', () => {
    const rows = machineRows(
      photos,
      {
        a: { state: 'sure', machine: 'dumbbell', also: ['kettlebell', 'bench'] },
        b: { state: 'sure', machine: 'bench' },
        c: { state: 'sure', machine: 'treadmill' },
      },
      [],
    );
    expect(rows.map(r => [r.key, r.photos.length, r.seenIn?.id])).toEqual([
      ['dumbbell', 1, undefined],
      ['bench', 1, undefined],
      ['treadmill', 1, undefined],
      ['kettlebell', 0, 'a'],
    ]);
  });
  test('nothing at all blocks too', () => expect(allSettled([])).toBe(false));
});

describe('detection', () => {
  afterEach(() => jest.restoreAllMocks());
  test('at most four at once, results one by one, a failed photo stops nothing, and it can be repeated', async () => {
    let now = 0;
    let most = 0;
    const spy = jest.spyOn(api, 'detect').mockImplementation(async ({ id }) => {
      most = Math.max(most, ++now);
      await new Promise(r => setTimeout(r, 5));
      now--;
      if (id === 'p2') throw new ApiError('gemini');
      return id === 'p3' ? { status: 'unsure', guesses: ['bench'] } : { status: 'sure', machine: 'treadmill' };
    });
    const photos = Array.from({ length: 8 }, (_, i) => photo(`p${i}`));
    useSession.getState().addPhotos(photos);
    await detect(photos);
    const { results, debug } = useSession.getState();
    expect(most).toBe(4);
    expect(results.p0).toEqual({ state: 'sure', machine: 'treadmill' });
    expect(results.p2).toEqual({ state: 'failed', error: 'gemini' });
    expect(results.p3).toEqual({ state: 'unsure', guesses: ['bench'] });
    expect(debug.detection).toBeGreaterThan(0);
    await detect(photos);
    expect(spy).toHaveBeenCalledTimes(9);
  });
  test('a removed photo gets no late result', () => {
    useSession.getState().setResult('gone', { state: 'waiting' });
    expect(useSession.getState().results).toEqual({});
  });
});

test('a new machine of the server gets its name and can be searched, without a new app', async () => {
  const names = machinesSchema.parse({ machines: { ...shipped, hoverboard: 'Hoverboard' } });
  const list = jest.spyOn(api, 'machines').mockResolvedValue(names);
  const spy = jest.spyOn(api, 'detect').mockResolvedValue({ status: 'sure', machine: 'hoverboard' });
  const photos = [photo('0')];
  useSession.getState().addPhotos(photos);
  await detect(photos);
  expect(useSession.getState().results).toEqual({ 0: { state: 'sure', machine: 'hoverboard' } });
  expect(machineName('hoverboard')).toBe('Hoverboard');
  expect(searchMachines('hover')).toEqual(['hoverboard']);
  list.mockRestore();
  spy.mockRestore();
  expect(machinesSchema.safeParse({ machines: {} }).success).toBe(false);
});

test('without the list of the server, unknown names are left out and nothing breaks', async () => {
  const answers = [
    { status: 'unsure', guesses: ['hoverboard', 'treadmill'] },
    { status: 'sure', machine: 'hoverboard' },
  ];
  const spy = jest.spyOn(api, 'detect').mockImplementation(async ({ id }) => detectionSchema.parse(answers[Number(id)]));
  const photos = [photo('0'), photo('1')];
  useSession.getState().addPhotos(photos);
  await detect(photos);
  expect(useSession.getState().results).toEqual({
    0: { state: 'unsure', guesses: ['treadmill'] },
    1: { state: 'unsure', guesses: [] },
  });
  spy.mockRestore();
});

describe('stations of a multi-gym', () => {
  const row = (...ids: string[]) =>
    machineRows(ids.map(photo), Object.fromEntries(ids.map(id => [id, { state: 'sure' as const, machine: 'multi_gym' }])), [])[0];
  const ticked = () => useSession.getState().stations?.ticked;
  afterEach(() => jest.restoreAllMocks());

  test('two photos show two sides, and the same photos are not looked at twice', async () => {
    const spy = jest
      .spyOn(api, 'stations')
      .mockImplementation(async ({ id }) => ({ stations: id === 'a' ? ['chest_press'] : ['leg_press', 'sauna'] }));
    await checkStations(row('a', 'b'));
    expect(ticked()).toEqual(['chest_press', 'leg_press']);
    useSession.getState().setStations({ ...useSession.getState().stations!, ticked: ['leg_press'] });
    await checkStations(row('a', 'b'));
    expect(ticked()).toEqual(['leg_press']);
    expect(spy).toHaveBeenCalledTimes(2);
  });
  test('the usual ones are ticked when nobody could look', async () => {
    jest.spyOn(api, 'stations').mockRejectedValue(new ApiError('gemini'));
    await checkStations(row('a'));
    expect(ticked()).toEqual(['chest_press', 'lat_pulldown', 'leg_extension']);
  });
});

describe('questions', () => {
  const by = (key: string) => questions.find(q => q.key === key)!;
  const { answers } = first;
  test('professional is stored as advanced', () => {
    const option = by('level').options.find(o => o.label === 'Professional')!;
    expect(tap(by('level'), answers, option.value)).toEqual({ level: 'advanced' });
  });
  test('several injuries, and none clears them', () => {
    const one = { ...answers, ...tap(by('injuries'), answers, 'knee') };
    const two = { ...one, ...tap(by('injuries'), one, 'neck') };
    expect(two.injuries).toEqual(['knee', 'neck']);
    expect(isSelected(by('injuries'), two, 'None')).toBe(false);
    expect(tap(by('injuries'), two, 'knee')).toEqual({ injuries: ['neck'] });
    expect(tap(by('injuries'), two, 'None')).toEqual({ injuries: [] });
  });
  test('minutes are a number', () => expect(tap(by('minutes'), answers, '45')).toEqual({ minutes: 45 }));
});

test('sets, holds and cardio are shown in their own units', () => {
  const text = (measure: 'reps' | 'seconds' | 'minutes') =>
    doseParts({ measure, sets: measure === 'minutes' ? 1 : 3, amount: 10, restSeconds: 60 }).map(p => `${p.label} ${p.value}`);
  expect(text('reps')).toEqual(['Sets 3', 'Reps 10', 'Rest 60 s']);
  expect(text('seconds')).toEqual(['Sets 3', 'Hold 10 s', 'Rest 60 s']);
  expect(text('minutes')).toEqual(['Minutes 10']);
});

test('the 3D page: address, commands and events', () => {
  expect(playerUrl('http://a:4000', { mode: 'view', bg: '#000000' })).toBe('http://a:4000/player/index.html?mode=view&bg=000000');
  expect(commandScript({ do: 'play' })).toBe('window.gym && window.gym({"do":"play"}); true;');
  expect(parseEvent('{"on":"fps","value":60}')).toEqual({ on: 'fps', value: 60 });
  expect(parseEvent('{"on":"else"}')).toBeNull();
  expect(parseEvent('nonsense')).toBeNull();
});

test('errors of the server and the network', () => {
  const answer = (status: number, error?: string) => ({ isAxiosError: true, response: { status, data: { error } } });
  expect(toErrorKind(answer(401, 'wrong_code'))).toBe('wrong_code');
  expect(toErrorKind(answer(413))).toBe('bad_photo');
  expect(toErrorKind(answer(500, 'toString'))).toBe('server');
  expect(toErrorKind({ isAxiosError: true })).toBe('offline');
});

test('both themes have the values of the design', () => {
  expect(lightColors).toMatchObject({ primary: '#4ABEF9', textSecondary: '#636366', cardBorder: '#E0E0E5' });
  expect(darkColors).toMatchObject({ canvas: '#000000', card: '#1C1C1E', primary: '#7CD3FB', divider: '#343A40' });
  for (const style of Object.values(typography)) expect(style).not.toHaveProperty('fontWeight');
});
