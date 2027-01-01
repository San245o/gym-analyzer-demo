import type { ReactElement } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { api } from '../src/core/api/api';
import { ApiError } from '../src/core/api/errors';
import type { Workout, WorkoutExercise } from '../src/core/api/schemas';
import { useSession } from '../src/core/store/session';
import { useSettings } from '../src/core/store/settings';
import { CreditsScreen } from '../src/screens/CreditsScreen';
import { ExerciseScreen } from '../src/screens/ExerciseScreen';
import { MachinesScreen } from '../src/screens/MachinesScreen';
import { PhotosScreen } from '../src/screens/PhotosScreen';
import { QuestionsScreen } from '../src/screens/QuestionsScreen';
import { SettingsScreen } from '../src/screens/SettingsScreen';
import { StartScreen } from '../src/screens/StartScreen';
import { WorkoutScreen } from '../src/screens/WorkoutScreen';

const mockNavigate = jest.fn();
let mockParams: object = {};
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: mockNavigate, goBack: jest.fn() }),
  useRoute: () => ({ params: mockParams }),
  useIsFocused: () => true,
  useFocusEffect: (effect: () => void) => require('react').useEffect(effect, [effect]),
}));

const exercise: WorkoutExercise = {
  id: 'lat-pulldown',
  name: 'Lat Pulldown',
  machine: 'lat_pulldown_machine',
  added: null,
  measure: 'reps',
  sets: 3,
  amount: 10,
  restSeconds: 75,
  reason: 'Good for your back.',
  how: ['Sit down.', 'Pull the bar down.'],
  muscles: [
    { name: 'Lats', share: 1 },
    { name: 'Biceps', share: 0.4 },
  ],
  mistakes: [{ id: 'swing', label: 'Body swings', region: 'back' }],
};
const plan: Workout = {
  status: 'ok',
  short: false,
  minutes: 28,
  exercises: [exercise, { ...exercise, id: 'push-up', name: 'Push-Up', machine: null, added: 'bodyweight' }],
};
const photo = (id: string) => ({ id, uri: `file:///${id}.jpg`, type: 'image/jpeg' });
const session = useSession.getState();
const settings = useSettings.getState();
let screen: ReactTestRenderer;

const settle = () =>
  act(async () => {
    await new Promise(resolve => setTimeout(resolve, 5));
  });
const show = async (element: ReactElement) => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { gcTime: Infinity } },
  });
  await act(async () => {
    screen = create(<QueryClientProvider client={client}>{element}</QueryClientProvider>);
  });
  await settle();
};
const text = () => {
  const words: string[] = [];
  const walk = (node: unknown): void => {
    if (typeof node === 'string') words.push(node);
    else if (Array.isArray(node)) node.forEach(walk);
    else if (node && typeof node === 'object') walk((node as { children: unknown }).children);
  };
  walk(screen.toJSON());
  return words.join(' | ');
};
const button = (label: string) => {
  const found = screen.root.findAll(n => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function');
  if (!found.length) throw new Error(`No button "${label}" in: ${text()}`);
  return found[0];
};
/** Waits a moment too: react-query tells the screen about results on a timer. */
const type = (label: string, value: string) =>
  act(async () =>
    screen.root.findAll(n => n.props.accessibilityLabel === label && n.props.onChangeText)[0].props.onChangeText(value),
  );
const press = (label: string) =>
  act(async () => {
    button(label).props.onPress();
    await new Promise(resolve => setTimeout(resolve, 5));
  });

beforeEach(() => {
  mockNavigate.mockClear();
  useSession.setState(session, true);
  useSettings.setState({ ...settings, server: 'http://pc:4000', code: 'ABCD2345', demo: false }, true);
  jest.spyOn(api, 'machines').mockRejectedValue(new ApiError('offline'));
});
afterEach(async () => {
  await act(async () => screen.unmount());
  jest.restoreAllMocks();
});

test('Start leads to photos, and to settings when the PC is not known', async () => {
  await show(<StartScreen />);
  expect(text()).not.toContain('Connect to your PC');
  await press('Add photos');
  expect(mockNavigate).toHaveBeenCalledWith('Photos');
  await act(async () => {
    useSettings.setState({ server: '' });
  });
  expect(text()).toContain('Connect to your PC');
});

test('Photos: empty, full and remove', async () => {
  await show(<PhotosScreen />);
  expect(text()).toContain('No photos yet');
  expect(button('Find machines').props.disabled).toBe(true);
  await act(async () => useSession.getState().addPhotos(Array.from({ length: 9 }, (_, i) => photo(`p${i}`))));
  expect(text()).toContain('8 photos is the most');
  await press('Remove photo 1');
  expect(text()).toContain('7 of 8 photos');
});

test('Machines: unsure and failed photos must be settled first', async () => {
  let failing = true;
  jest.spyOn(api, 'detect').mockImplementation(async ({ id }) => {
    if (id === 'a') return { status: 'sure', machine: 'treadmill' };
    if (id === 'b') return { status: 'unsure', guesses: ['bench', 'barbell'] };
    if (failing) throw new ApiError('gemini');
    return { status: 'sure', machine: 'treadmill' };
  });
  useSession.getState().addPhotos(['a', 'b', 'c'].map(photo));
  await show(<MachinesScreen />);
  expect(text()).toContain('Gemini did not answer');
  expect(text()).toContain('2 photos need your answer first.');
  expect(button('Continue').props.disabled).toBe(true);
  await press('Barbell');
  expect(text()).toContain('1 photo needs your answer first.');
  failing = false;
  await press('Try again');
  expect(text()).toContain('2 photos of this machine');
  await press('Continue');
  expect(mockNavigate).toHaveBeenCalledWith('Questions');
});

test('Machines: change, add by hand and remove', async () => {
  jest.spyOn(api, 'detect').mockResolvedValue({ status: 'sure', machine: 'treadmill' });
  useSession.getState().addPhotos([photo('a')]);
  await show(<MachinesScreen />);
  await press('Change Treadmill');
  await type('Search machines', 'ellip');
  await press('Elliptical');
  expect(useSession.getState().results.a).toEqual({ state: 'chosen', machine: 'elliptical' });
  await press('Add a machine');
  await type('Search machines', 'kettle');
  await press('Kettlebell');
  expect(useSession.getState().extra).toEqual(['kettlebell']);
  await press('Remove Elliptical');
  await press('Remove Kettlebell');
  expect(text()).toContain('No machines');
});

test('Machines: what else is in a photo can be removed or changed on its own', async () => {
  jest
    .spyOn(api, 'detect')
    .mockResolvedValue({ status: 'sure', machine: 'dumbbell', also: ['kettlebell', 'barbell', 'hoverboard'] });
  useSession.getState().addPhotos([photo('a')]);
  await show(<MachinesScreen />);
  expect(text()).toContain('Also in this photo');
  expect(useSession.getState().results.a).toMatchObject({ also: ['kettlebell', 'barbell'] });
  await press('Remove Kettlebell');
  expect(useSession.getState().results.a).toEqual({ state: 'sure', machine: 'dumbbell', also: ['barbell'] });
  await press('Change Barbell');
  await type('Search machines', 'ellip');
  await press('Elliptical');
  expect(useSession.getState().results.a).toEqual({ state: 'sure', machine: 'dumbbell', also: [] });
  expect(useSession.getState().extra).toEqual(['elliptical']);
  await press('Remove Dumbbells');
  expect(useSession.getState().photos).toEqual([]);
});

test('Machines: a multi-gym needs at least one station, and the user can change them', async () => {
  jest.spyOn(api, 'detect').mockResolvedValue({ status: 'sure', machine: 'multi_gym' });
  let answer!: (found: { stations: string[] }) => void;
  jest.spyOn(api, 'stations').mockReturnValue(new Promise(resolve => (answer = resolve)));
  useSession.getState().addPhotos([photo('a')]);
  await show(<MachinesScreen />);
  expect(text()).toContain('Looking for the stations');
  expect(button('Continue').props.disabled).toBe(true);
  await act(async () => answer({ stations: ['leg_press'] }));
  expect(button('Continue').props.disabled).toBe(false);
  await press('Leg press');
  expect(text()).toContain('Pick at least one station');
  expect(button('Continue').props.disabled).toBe(true);
  await press('Low cable');
  expect(useSession.getState().stations?.ticked).toEqual(['low_cable']);
  await press('Remove Multi-Gym');
  expect(useSession.getState().stations).toBeNull();
});

test('Questions: all seven, then the workout', async () => {
  await show(<QuestionsScreen />);
  expect(button('Next').props.disabled).toBe(true);
  for (const answer of ['Professional', 'Lose fat', 'Legs', '45 minutes', 'Knee']) {
    await press(answer);
    await press('Next');
  }
  await press('Female');
  await press('Next');
  await type('More instructions', 'No squats');
  await press('Create workout');
  expect(mockNavigate).toHaveBeenCalledWith('Workout');
  expect(useSession.getState().answers).toEqual({
    level: 'advanced',
    goal: 'lose_fat',
    focus: ['legs'],
    minutes: 45,
    injuries: ['knee'],
    body: 'female',
    note: 'No squats',
  });
});

test('Questions: heart or blood pressure stops here', async () => {
  useSession.getState().answer({ level: 'beginner', goal: 'lose_fat', minutes: 20 });
  await show(<QuestionsScreen />);
  for (let i = 0; i < 4; i++) await press('Next');
  await press('Heart or blood pressure');
  await press('Next');
  expect(text()).toContain('Please ask a doctor first');
  expect(mockNavigate).not.toHaveBeenCalled();
  await press('Change my answer');
  expect(text()).toContain('Any pain or injuries?');
});

describe('Workout', () => {
  beforeEach(() => {
    useSession.getState().setExtra(['lat_pulldown_machine']);
    useSession.getState().answer({ level: 'beginner', goal: 'lose_fat', minutes: 30 });
    jest.spyOn(api, 'firstGuess').mockResolvedValue({ id: 'lat-pulldown' });
  });

  test('loads the 3D files while the workout is still being made, then shows the cards', async () => {
    let finish!: (workout: Workout) => void;
    const workout = jest.spyOn(api, 'workout').mockReturnValue(new Promise(resolve => (finish = resolve)));
    await show(<WorkoutScreen />);
    expect(screen.root.findAllByProps({ accessibilityLabel: 'Creating your workout' }).length).toBeGreaterThan(0);
    expect(screen.root.findAllByProps({ testID: 'webview' })[0].props.source.uri).toContain(
      'mode=prefetch&id=lat-pulldown&sex=male',
    );
    expect(workout.mock.calls[0][0]).toEqual({
      machines: ['lat_pulldown_machine'],
      answers: { level: 'beginner', goal: 'lose_fat', focus: [], minutes: 30, injuries: [] },
    });
    await act(async () => finish(plan));
    await settle();
    for (const part of [
      '2 exercises',
      'Lat Pulldown',
      'Good for your back.',
      'Added: bodyweight',
      'No machine needed',
      'Not medical advice',
    ]) {
      expect(text()).toContain(part);
    }
    await press('Lat Pulldown. Show in 3D.');
    expect(mockNavigate).toHaveBeenCalledWith('Exercise', { exercise });
  });

  test('shows an error with a retry', async () => {
    const workout = jest.spyOn(api, 'workout').mockRejectedValueOnce(new ApiError('offline')).mockResolvedValue(plan);
    await show(<WorkoutScreen />);
    expect(text()).toContain('PC not found');
    await press('Try again');
    expect(workout).toHaveBeenCalledTimes(2);
    expect(text()).toContain('2 exercises');
  });

  test('says when nothing is safe, and what came of the instructions', async () => {
    jest.spyOn(api, 'workout').mockResolvedValue({ status: 'nothing_safe' });
    await show(<WorkoutScreen />);
    expect(text()).toContain('Nothing safe found');
    await act(async () => screen.unmount());
    const say = async (note: object) => {
      jest.spyOn(api, 'workout').mockResolvedValue({ ...plan, note } as Workout);
      // Spaces around it do not count.
      useSession.getState().answer({ note: ` ${JSON.stringify(note)} ` });
      await show(<WorkoutScreen />);
      await settle();
      const shown = text();
      await act(async () => screen.unmount());
      return shown;
    };
    expect(await say({ read: true, used: ['No squats'] })).toContain('No squats');
    expect(await say({ read: true, used: [] })).toContain('Nothing in them could be used');
    expect(await say({ read: false, used: [] })).toContain('could not read them');
    const sent = (api.workout as jest.Mock).mock.calls.at(-1)[0];
    expect(sent.answers.note).toBe('{"read":false,"used":[]}');
    await show(<WorkoutScreen />);
  });
});

describe('Exercise', () => {
  const { sent } = require('react-native-webview') as { sent: string[] };
  const say = (event: object) =>
    act(async () =>
      screen.root.findAllByProps({ testID: 'webview' })[0].props.onMessage({ nativeEvent: { data: JSON.stringify(event) } }),
    );
  beforeEach(() => {
    sent.length = 0;
    mockParams = { exercise };
  });

  test('text first, then 3D with all controls', async () => {
    await show(<ExerciseScreen />);
    expect(text()).toContain('Good for your back.');
    expect(text()).toContain('2. Pull the bar down.');
    expect(text()).toContain('Loading 3D');
    await say({ on: 'ready' });
    expect(sent.at(-1)).toContain('"do":"load","id":"lat-pulldown","sex":"male","shares":[1,0.4]');
    await say({ on: 'loaded', id: 'lat-pulldown', ms: 5 });
    expect(text()).not.toContain('Loading 3D');
    await press('Pause');
    expect(sent.at(-1)).toContain('pause');
    await press('Slow motion');
    expect(sent.at(-1)).toContain('"do":"speed","value":0.35');
    await press('Biceps');
    expect(sent.at(-1)).toContain('"do":"muscle","index":2');
    await press('Common mistake');
    expect(sent.at(-1)).toContain('"mistake":{"id":"swing","region":"back"},"wrong":true');
    await press('Correct');
    expect(sent.at(-1)).toContain('"mistake":null');
    await say({ on: 'fps', value: 58 });
    expect(useSession.getState().debug).toMatchObject({ fps: 58, load3d: expect.any(Number) });
  });

  test('keeps the text when 3D fails, and can try again', async () => {
    await show(<ExerciseScreen />);
    await say({ on: 'failed', reason: 'files' });
    expect(text()).toContain('3D could not be loaded');
    expect(text()).toContain('Good for your back.');
    expect(screen.root.findAllByProps({ testID: 'webview' })).toHaveLength(0);
    await press('Try again');
    expect(screen.root.findAllByProps({ testID: 'webview' }).length).toBeGreaterThan(0);
  });
});

test('Settings: tests the connection with what was typed', async () => {
  const status = jest
    .spyOn(api, 'status')
    .mockRejectedValueOnce(new ApiError('wrong_code'))
    .mockResolvedValue({ ok: true, hasKey: false });
  await show(<SettingsScreen />);
  await type('Server address', '10.0.0.5');
  await press('Test connection');
  expect(status).toHaveBeenCalledWith('http://10.0.0.5:4000', 'ABCD2345');
  expect(text()).toContain('Wrong access code');
  await press('Test connection');
  expect(text()).toContain('only demo mode works');
  await press('Debug line, Shows loading times and 3D frames per second.');
  expect(useSettings.getState().debug).toBe(true);
});

test('Credits name every source', async () => {
  await show(<CreditsScreen />);
  for (const part of ['TalkToFit', 'gym3d', 'MoveKit', 'CC BY 4.0', 'Space Grotesk', 'devteamdrew'])
    expect(text()).toContain(part);
});
